import { once } from 'node:events';
import { IncomingMessage, ServerResponse } from 'node:http';
import { connect, Socket } from 'node:net';

import type { JobDetail, StreamMessage } from '@leo/core/api';
import { FAKE_SCENARIOS } from '@leo/core/fakeScenarios';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { startApi } from './apiFixture';
import { streamEvents } from './eventStream';
import { createJobBoard } from './jobBoard';

let api: Awaited<ReturnType<typeof startApi>>;
beforeEach(async () => {
  api = await startApi();
});
afterEach(async () => {
  vi.useRealTimers();
  await api.close();
});

type Received = { readonly id: number; readonly message: StreamMessage };

/** Connects as a browser would, after `lastId` if it was connected before. */
const listen = async (lastId?: number) => {
  const response = await api.ask(
    '/api/events',
    lastId === undefined ? {} : { 'last-event-id': String(lastId) },
  );
  const reader = response.body?.pipeThrough(new TextDecoderStream()).getReader();
  let text = '';
  /** Reads until the text it has so far will do. */
  const readUntil = async (isEnough: (text: string) => boolean): Promise<string> => {
    while (!isEnough(text)) {
      const { value, done } = (await reader?.read()) ?? { done: true };
      if (done) throw new Error('The stream ended');
      text += value;
    }
    return text;
  };
  const received = (): readonly Received[] =>
    [...text.matchAll(/^id: (\d+)\ndata: (.*)\n\n/gm)].map(([, id, data]) => ({
      id: Number(id),
      message: JSON.parse(data ?? '') as StreamMessage,
    }));
  await readUntil((start) => start.includes('\n\n'));
  const [, first] = /^id: (\d+)$/m.exec(text) ?? [];
  return {
    response,
    /** Where the stream begins. */
    first: Number(first),
    readUntil,
    /** Every message up to the one with this id. */
    upTo: async (id: number) => {
      await readUntil(() => received().some((each) => each.id >= id));
      return received();
    },
    close: () => reader?.cancel(),
  };
};

const jobIn = (message: StreamMessage) => {
  if (message.type !== 'job') throw new Error(`Not about a job: ${message.type}`);
  return message.job;
};

const seqs = () => api.log.eventsSince(0).map(({ seq }) => seq);
const lastSeq = () => seqs().at(-1) ?? 0;

it('sends a message for each event as it happens', async () => {
  const { response, upTo, close } = await listen();
  expect(response.headers.get('content-type')).toBe('text/event-stream');
  await api.run(FAKE_SCENARIOS.sensitive);

  const received = await upTo(lastSeq());
  expect(received.map(({ id }) => id)).toEqual(seqs());
  const { summary, activity, item, controls } = await api.get<JobDetail>('/api/jobs/1');
  expect(received.at(-1)?.message).toEqual({
    type: 'job',
    job: summary,
    activity: activity[0],
    unread: [],
    item,
    controls,
    plan: null,
  });
  expect(item?.ask.prompt).toBe('Approve this change?');
  expect(received.at(-2)?.message).toMatchObject({ item: null });
  expect(received.map(({ message }) => jobIn(message).currentStep).slice(0, 4)).toEqual([
    null,
    'spec',
    'spec',
    'build',
  ]);
  await close();
});

it('misses nothing and repeats nothing when it drops halfway', async () => {
  await api.run(FAKE_SCENARIOS.sensitive);
  const first = await listen();
  await api.run(FAKE_SCENARIOS['checks-fail']);
  const before = (await first.upTo(20)).filter(({ id }) => id <= 20);
  await first.close();

  // Both jobs move while nobody listens, and one of them had begun before the drop.
  api.log.append({ jobId: '1', type: 'stopped' });
  await api.run({});
  const second = await listen(20);
  expect(second.first).toBe(20);
  api.log.append({ jobId: await api.run({ spec: [null] }), type: 'stopped' });

  const after = await second.upTo(lastSeq());
  const start = before[0]?.id ?? 0;
  expect([...before, ...after].map(({ id }) => id)).toEqual(seqs().filter((seq) => seq >= start));
  await second.close();

  const uninterrupted = await listen(0);
  const whole = await uninterrupted.upTo(lastSeq());
  expect(whole.filter(({ id }) => id >= start)).toEqual([...before, ...after]);
  await uninterrupted.close();
});

it('sends nothing old to a client that never was connected', async () => {
  await api.run({});
  const last = lastSeq();
  const { first, upTo, close } = await listen();
  // The browser asks for what comes after this if it drops before the first message.
  expect(first).toBe(last);
  const { seq } = api.log.append({ jobId: await api.run({ spec: [null] }), type: 'stopped' });
  expect((await upTo(seq)).every(({ message }) => jobIn(message).id === '2')).toBe(true);
  await close();
});

it('lets go of a client that does not read, and serves the others', async () => {
  const id = await api.run({ spec: [null] });
  api.log.append({ jobId: id, type: 'answered', answer: { choice: 'Yes' } });
  const other = await listen();
  const { hostname, port } = new URL(api.link);
  const stuck = connect(Number(port), hostname);
  stuck.write(`GET /api/events HTTP/1.1\r\nHost: leo\r\nCookie: ${api.cookie}\r\n\r\n`);
  await once(stuck, 'readable');

  const text = 'x'.repeat(200_000);
  const event = { type: 'step_event', step: 'spec', event: { type: 'output', text } } as const;
  // Lets the other client keep up: it reads each message before the next is sent.
  for (let count = 1; count <= 60; count += 1) {
    api.log.append({ jobId: id, ...event });
    await other.readUntil((read) => read.length > count * text.length);
  }
  stuck.on('error', () => undefined).resume();
  await once(stuck, 'close');
  await other.close();
});

it('stops listening when the client goes away', () => {
  const unsubscribe = vi.fn();
  const request = new IncomingMessage(new Socket());
  const response = new ServerResponse(request);
  const exchange = { request, response, url: new URL(api.link), params: {} };
  const subscribe = () => unsubscribe;
  streamEvents(exchange, {
    board: { ...createJobBoard(api.log), subscribe },
    integrations: { list: () => [], subscribe },
  });
  expect(unsubscribe).not.toHaveBeenCalled();
  response.emit('close');
  expect(unsubscribe).toHaveBeenCalledTimes(2);
});

it('sends a sign of life every 15 seconds, until the client goes away', async () => {
  vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
  const { readUntil, close } = await listen();
  expect(vi.getTimerCount()).toBe(1);
  vi.advanceTimersByTime(30_000);
  await readUntil((text) => text.endsWith(':\n\n:\n\n'));
  await close();
  await vi.waitFor(() => {
    expect(vi.getTimerCount()).toBe(0);
  });
});
