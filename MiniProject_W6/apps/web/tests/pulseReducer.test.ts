import { describe, expect, it } from 'vitest';
import { initialPulseState, pulseReducer } from '../src/state/pulseReducer';
import { post } from './fixtures';

describe('pulseReducer (pure)', () => {
  it('dedupes the optimistic copy, the POST response and the Change Stream echo by clientRequestId', () => {
    const optimistic = post(1, { id: 'pending-x' });
    let state = pulseReducer(initialPulseState, { type: 'feed/upserted', post: optimistic });
    state = pulseReducer(state, { type: 'feed/upserted', post: post(1) });
    state = pulseReducer(state, { type: 'realtime/event', event: { collection: 'posts', operation: 'insert', id: 'p1', document: { ...post(1) }, emittedAt: '2026-12-20T12:01:00.000Z' } });
    expect(state.feed).toHaveLength(1);
    expect(state.feed[0]?.id).toBe('p1');
  });
  it('keeps the feed newest-first and rolls back a failed optimistic post', () => {
    let state = pulseReducer(initialPulseState, { type: 'feed/loaded', posts: [post(1), post(3), post(2)] });
    expect(state.feed.map((p) => p.id)).toEqual(['p3', 'p2', 'p1']);
    state = pulseReducer(state, { type: 'feed/removed', clientRequestId: post(2).clientRequestId });
    expect(state.feed.map((p) => p.id)).toEqual(['p3', 'p1']);
  });
  it('never lets a late, smaller signature count overwrite a newer one', () => {
    let state = pulseReducer(initialPulseState, { type: 'petition/count', petitionId: 'p', signatures: 12 });
    state = pulseReducer(state, { type: 'petition/count', petitionId: 'p', signatures: 9 });
    expect(state.signatures['p']).toBe(12);
  });
  it('turns Change Stream events into activity, tracker refreshes and petition counts', () => {
    let state = pulseReducer(initialPulseState, { type: 'realtime/event', event: { collection: 'streaks', operation: 'insert', id: 's', document: { losingStreak: 6 }, emittedAt: '2026-12-20T12:00:00.000Z' } });
    state = pulseReducer(state, { type: 'realtime/event', event: { collection: 'petitions', operation: 'update', id: 'pet', document: { signatures: 42 }, emittedAt: '2026-12-20T12:00:01.000Z' } });
    expect(state.trackerVersion).toBe(1);
    expect(state.signatures['pet']).toBe(42);
    expect(state.activity.map((a) => a.label)).toEqual(['Petition now at 42 signatures', 'Tracker updated: losing streak 6']);
  });
  it('ignores a malformed post event instead of corrupting the feed', () => {
    const state = pulseReducer(initialPulseState, { type: 'realtime/event', event: { collection: 'posts', operation: 'insert', id: 'x', document: { body: 42 }, emittedAt: '2026-12-20T12:00:00.000Z' } });
    expect(state.feed).toEqual([]);
    expect(state.activity).toHaveLength(1);
  });
});
