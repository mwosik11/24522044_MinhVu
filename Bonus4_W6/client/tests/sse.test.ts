import { describe, expect, it } from 'vitest';
import { readSse, type SseEvent } from '../src/lib/sse';

function streamOf(...chunks: string[]): ReadableStream<Uint8Array> {
  const encoder = new TextEncoder();
  return new ReadableStream({
    start(controller) {
      chunks.forEach((c) => controller.enqueue(encoder.encode(c)));
      controller.close();
    },
  });
}

async function collect(stream: ReadableStream<Uint8Array>): Promise<SseEvent[]> {
  const out: SseEvent[] = [];
  for await (const e of readSse(stream)) out.push(e);
  return out;
}

describe('readSse', () => {
  it('parses events split across arbitrary network chunks', async () => {
    const events = await collect(streamOf('data: {"t":"Xin "}\n\nda', 'ta: {"t":"chào"}\n', '\nevent: done\ndata: {}\n\n'));
    expect(events).toEqual([
      { event: 'message', data: '{"t":"Xin "}' },
      { event: 'message', data: '{"t":"chào"}' },
      { event: 'done', data: '{}' },
    ]);
  });

  it('decodes multi-byte UTF-8 split in the middle of a character', async () => {
    const bytes = new TextEncoder().encode('data: {"t":"bằng chứng"}\n\n');
    const stream = new ReadableStream<Uint8Array>({
      start(c) {
        c.enqueue(bytes.slice(0, 15));
        c.enqueue(bytes.slice(15));
        c.close();
      },
    });
    expect((await collect(stream))[0]?.data).toBe('{"t":"bằng chứng"}');
  });

  it('ignores comments/heartbeats and handles CRLF', async () => {
    const events = await collect(streamOf(': ping\r\n\r\ndata: a\r\n\r\n'));
    expect(events).toEqual([{ event: 'message', data: 'a' }]);
  });
});