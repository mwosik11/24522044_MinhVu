// Run with: npm test — no MongoDB, Firebase or Pusher account needed (all injected / stubbed).
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { EventEmitter } from 'node:events';
import Pusher from 'pusher';
import { createApp } from '../src/app.js';
import { Message } from '../src/models/Message.js';
import { MESSAGE_PIPELINE, startMessageStream } from '../src/realtime/messageStream.js';

// ---------- fakes ----------
const fakeVerify = async (token) => {
  if (token === 'good-token') return { uid: 'u1', name: 'Test User', picture: null };
  throw new Error('invalid token');
};
const pusher = new Pusher({ appId: '1', key: 'test-key', secret: 'test-secret', cluster: 'ap1' });
const stored = [];
Message.find = () => ({
  sort() { return this; },
  limit() { return this; },
  lean: async () => [...stored].reverse(),
});
Message.create = async (doc) => {
  const saved = { _id: `m${stored.length}`, createdAt: new Date(), ...doc };
  stored.push(saved);
  return saved;
};

const app = createApp({ clientOrigins: ['http://localhost:5175'], verifyIdToken: fakeVerify, pusher });
const server = app.listen(0);
const base = `http://127.0.0.1:${server.address().port}`;
test.after(() => server.close());

const auth = { Authorization: 'Bearer good-token' };
const postMessage = (body, headers = auth) =>
  fetch(`${base}/api/v2/rooms/appeal-hub/messages`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify(body),
  });

// ---------- auth guard ----------
test('401 without token, with a malformed header, or with an invalid token', async () => {
  assert.equal((await fetch(`${base}/api/v2/rooms/appeal-hub/messages`)).status, 401);
  assert.equal((await postMessage({ text: 'hi' }, { Authorization: 'Token abc' })).status, 401);
  assert.equal((await postMessage({ text: 'hi' }, { Authorization: 'Bearer forged' })).status, 401);
  assert.equal(stored.length, 0, 'nothing may be written without a valid token');
});

// ---------- rooms ----------
test('room directory is public and lists exactly two rooms', async () => {
  const body = await (await fetch(`${base}/api/v2/rooms`)).json();
  assert.deepEqual(body.items.map((r) => r.id), ['appeal-hub', 'hen-ho']);
});

test('posting: identity comes from the token, text is sanitized, unknown keys are rejected', async () => {
  const res = await postMessage({ text: '  <b>Stable 60fps</b> handcam  ' });
  assert.equal(res.status, 201);
  const msg = await res.json();
  assert.equal(msg.senderUid, 'u1');
  assert.equal(msg.text, 'Stable 60fps handcam');

  assert.equal((await postMessage({ text: 'spoof', senderUid: 'admin' })).status, 422);
  assert.equal((await postMessage({ text: '   ' })).status, 422);
  assert.equal((await postMessage({ text: 'x'.repeat(1001) })).status, 422);
  const unknownRoom = await fetch(`${base}/api/v2/rooms/secret-room/messages`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...auth },
    body: JSON.stringify({ text: 'hi' }),
  });
  assert.equal(unknownRoom.status, 404);
});

test('history returns messages oldest → newest', async () => {
  await postMessage({ text: 'second message' });
  const body = await (await fetch(`${base}/api/v2/rooms/appeal-hub/messages?limit=10`, { headers: auth })).json();
  assert.deepEqual(body.items.map((m) => m.text), ['Stable 60fps handcam', 'second message']);
});

// ---------- Pusher channel authorization ----------
const authorize = (form, headers = auth) =>
  fetch(`${base}/api/pusher/auth`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded', ...headers },
    body: new URLSearchParams(form),
  });

test('pusher auth: 401 without token, 403 for foreign channels, valid HMAC for room channels', async () => {
  const form = { socket_id: '123.456', channel_name: 'private-room-appeal-hub' };
  assert.equal((await authorize(form, {})).status, 401);
  assert.equal((await authorize({ ...form, channel_name: 'private-admin' })).status, 403);
  assert.equal((await authorize({ ...form, socket_id: 'abc' })).status, 400);

  const res = await authorize(form);
  assert.equal(res.status, 200);
  const { auth: signature } = await res.json();
  const expected = createHmac('sha256', 'test-secret').update('123.456:private-room-appeal-hub').digest('hex');
  assert.equal(signature, `test-key:${expected}`);
});

// ---------- Change Stream ----------
function fakeWatchFactory() {
  const calls = [];
  const watch = (pipeline, options) => {
    const stream = new EventEmitter();
    stream.close = async () => {};
    calls.push({ pipeline, options, stream });
    return stream;
  };
  return { watch, calls };
}

const insertEvent = (id, text) => ({
  _id: { _data: `token-${id}` },
  operationType: 'insert',
  fullDocument: { _id: id, roomId: 'hen-ho', text, senderUid: 'u2', senderName: 'B', createdAt: new Date() },
});

test('change stream: scoped pipeline, publishes inserts, survives publish errors', async () => {
  const { watch, calls } = fakeWatchFactory();
  const published = [];
  let failNext = true;
  const handle = startMessageStream({
    watch,
    publish: async (msg) => {
      if (failNext) {
        failNext = false;
        throw new Error('pusher down');
      }
      published.push(msg);
    },
    logger: { error() {} },
  });

  assert.deepEqual(calls[0].pipeline, MESSAGE_PIPELINE);
  calls[0].stream.emit('change', insertEvent('a1', 'lost to pusher outage'));
  calls[0].stream.emit('change', insertEvent('a2', 'hello'));
  await new Promise((r) => setTimeout(r, 10));
  assert.deepEqual(published.map((m) => m._id), ['a2']);
  assert.equal(published[0].roomId, 'hen-ho');
  await handle.close();
});

test('change stream: reconnects after errors and resumes after the last token', async () => {
  const { watch, calls } = fakeWatchFactory();
  const handle = startMessageStream({ watch, publish: async () => {}, retryDelaysMs: [5], logger: { error() {} } });
  calls[0].stream.emit('change', insertEvent('b1', 'x'));
  calls[0].stream.emit('error', new Error('network blip'));
  await new Promise((r) => setTimeout(r, 30));
  assert.equal(calls.length, 2, 'stream was reopened');
  assert.deepEqual(calls[1].options, { resumeAfter: { _data: 'token-b1' } });

  // 3 consecutive failures → drop the (possibly stale) resume token
  calls[1].stream.emit('error', new Error('e2'));
  await new Promise((r) => setTimeout(r, 30));
  calls[2].stream.emit('error', new Error('e3'));
  await new Promise((r) => setTimeout(r, 30));
  assert.deepEqual(calls.at(-1).options, {});

  await handle.close();
  calls.at(-1).stream.emit('error', new Error('after close'));
  await new Promise((r) => setTimeout(r, 30));
  const countAfterClose = calls.length;
  await new Promise((r) => setTimeout(r, 30));
  assert.equal(calls.length, countAfterClose, 'no reconnect after close()');
});