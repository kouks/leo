import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { detailOf, jobOf, messageOf, TEMPLATE } from './leoFixture';
import { type Answers, stubLeo } from './leoServerFixture';
import { createLeoStore } from './leoStore';

const JOBS = [jobOf(), jobOf({ id: '12', name: 'Login rate limit', seq: 8 })];

const PLAN = { used: 0.4, resetsAt: '2026-01-05T14:10:00.000Z', isReached: false };

let answers: Answers;
let leo: ReturnType<typeof stubLeo>;
let store: ReturnType<typeof createLeoStore>;
let disconnect: () => void;

/** Lets every answer arrive. */
const settle = () => vi.advanceTimersByTimeAsync(0);
const connect = async () => {
  disconnect = store.connect();
  leo.open();
  await settle();
};
const jobs = () => store.get().jobs?.map(({ id, status, seq }) => [id, status, seq]);
const detail = (id = '14') => {
  const found = store.get().details[id];
  if (found === undefined || found === 'missing') throw new Error(`Job ${id} is not loaded`);
  return found;
};

beforeEach(() => {
  vi.useFakeTimers();
  answers = {
    '/api/templates': [TEMPLATE],
    '/api/jobs': JOBS,
    '/api/jobs/14': detailOf(),
    '/api/health': { ok: true },
    '/api/usage': PLAN,
  };
  leo = stubLeo(answers);
  store = createLeoStore();
});
afterEach(() => {
  disconnect();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('loading', () => {
  it('waits for the stream, so that nothing falls between the two', async () => {
    disconnect = store.connect();
    await settle();
    expect(leo.asked).toEqual([]);
    expect(store.get()).toMatchObject({ connection: 'connecting', templates: null, jobs: null });
    leo.open();
    await settle();
    expect(store.get()).toEqual({
      connection: 'live',
      templates: [TEMPLATE],
      jobs: JOBS,
      finished: null,
      details: {},
      plan: PLAN,
      diff: null,
    });
  });

  it('keeps what the stream says while an older answer is on its way', async () => {
    store.watchJob('14');
    disconnect = store.connect();
    leo.open();
    const activity = { seq: 11, at: '2026-01-05T12:39:00.000Z', text: 'Build done' };
    leo.send(messageOf({ seq: 11 }, { activity }));
    leo.send(messageOf({ id: '12', status: 'done', seq: 12 }));
    leo.send(messageOf({ id: '15', seq: 13 }));
    await settle();
    expect(jobs()).toEqual([
      ['15', 'running', 13],
      ['14', 'running', 11],
    ]);
    expect(detail().activity[0]).toEqual(activity);
  });
});

describe('a message', () => {
  it('changes its job without a new request, and no other', async () => {
    store.watchJob('14');
    await connect();
    const asked = leo.asked.length;
    const before = { job: store.get().jobs?.[1], activity: detail().activity };
    const spec = [{ kind: 'text', text: 'Export it.' }] as const;
    leo.send(messageOf({ currentStep: 'checks', seq: 20 }, { spec }));

    expect(store.get().jobs?.[0]?.currentStep).toBe('checks');
    expect(store.get().jobs?.[1]).toBe(before.job);
    expect(detail()).toMatchObject({ summary: { currentStep: 'checks' }, spec });
    expect(detail().activity).toBe(before.activity);
    const own = detail();
    leo.send(messageOf({ id: '12', seq: 21 }));
    expect(detail()).toBe(own);
    expect(leo.asked).toHaveLength(asked);
  });

  it('counts once, however often it comes', async () => {
    store.watchJob('14');
    await connect();
    const activity = { seq: 11, at: '2026-01-05T12:39:00.000Z', text: 'Build done' };
    const running = messageOf({ seq: 11 }, { activity });
    leo.send(running);
    leo.send(running);
    expect(detail().activity.filter(({ seq }) => seq === 11)).toHaveLength(1);

    leo.send(messageOf({ status: 'stopped', seq: 12 }));
    leo.send(running);
    expect(jobs()).toEqual([['12', 'running', 8]]);
  });

  it('puts a new job first and drops a finished one', async () => {
    await connect();
    leo.send(messageOf({ id: '15', seq: 20 }));
    leo.send(messageOf({ id: '12', status: 'failed', seq: 21 }));
    expect(jobs()?.map(([id]) => id)).toEqual(['15', '14']);
  });
});

describe('one job', () => {
  it('is loaded while it is watched', async () => {
    await connect();
    const stop = store.watchJob('14');
    await settle();
    expect(detail()).toEqual(detailOf());
    stop();
    expect(store.get().details).toEqual({});
  });

  it('is missing when Leo has none', async () => {
    await connect();
    store.watchJob('99');
    await settle();
    expect(store.get().details).toEqual({ '99': 'missing' });
    expect(store.get().connection).toBe('live');
  });
});

describe('what a job changed', () => {
  const DIFF = '/api/jobs/14/diff';
  const diffOf = (isCut: boolean) => ({ files: [], isCut });
  const changes = () => store.get().diff?.changes;

  it('is loaded when it is opened, and again when the stream starts over', async () => {
    answers[DIFF] = diffOf(false);
    await connect();
    expect(leo.asked).not.toContain(DIFF);
    store.openDiff('14');
    await settle();
    expect(store.get().diff).toEqual({ jobId: '14', changes: diffOf(false) });

    answers[DIFF] = diffOf(true);
    leo.refuse();
    await vi.advanceTimersByTimeAsync(2000);
    leo.open();
    await settle();
    expect(changes()).toEqual(diffOf(true));
  });

  it('is the newest one, in whatever order the answers come', async () => {
    await connect();
    const { promise, resolve } = Promise.withResolvers<unknown>();
    answers[DIFF] = promise;
    store.openDiff('14');
    answers[DIFF] = diffOf(true);
    store.openDiff('14');
    await settle();
    resolve(diffOf(false));
    await settle();
    expect(changes()).toEqual(diffOf(true));
  });

  it('may fail without the rest', async () => {
    await connect();
    answers[DIFF] = 500;
    store.openDiff('14');
    await settle();
    expect(changes()).toBe('failed');
    expect(store.get().connection).toBe('live');
    expect(leo.streams).toHaveLength(1);
  });
});

describe('the finished jobs', () => {
  const page = (...ids: readonly number[]) =>
    ids.map((id) => jobOf({ id: String(id), status: 'done', seq: id }));
  const ids = () => store.get().finished?.jobs.map(({ id }) => id);
  const pages = () => leo.asked.filter((path) => path.includes('finished'));

  beforeEach(() => {
    answers['/api/jobs?finished=true'] = { jobs: page(6, 5), hasMore: true };
    answers['/api/jobs?finished=true&before=5'] = { jobs: page(4, 3), hasMore: false };
  });

  it('are loaded once somebody looks, and only once', async () => {
    await connect();
    expect(pages()).toEqual([]);
    store.openHistory();
    store.openHistory();
    await settle();
    expect(ids()).toEqual(['6', '5']);
    expect(pages()).toHaveLength(1);
  });

  it('come a page at a time, whichever way they are asked for', async () => {
    store.openHistory();
    await connect();
    store.loadOlder();
    store.loadOlder();
    await settle();
    expect(ids()).toEqual(['6', '5', '4', '3']);
    expect(store.get().finished?.hasMore).toBe(false);
  });

  it('gain a job as it finishes', async () => {
    store.openHistory();
    await connect();
    leo.send(messageOf({ seq: 20 }));
    expect(ids()).toEqual(['6', '5']);
    leo.send(messageOf({ status: 'failed', seq: 21 }));
    expect(ids()).toEqual(['14', '6', '5']);
    expect(jobs()?.map(([id]) => id)).toEqual(['12']);
  });

  it('have a job once when it finishes while they load', async () => {
    store.openHistory();
    disconnect = store.connect();
    leo.open();
    leo.send(messageOf({ id: '6', status: 'done', seq: 6 }));
    await settle();
    expect(ids()).toEqual(['6', '5']);
  });

  it('are loaded again when the stream starts over', async () => {
    store.openHistory();
    await connect();
    leo.refuse();
    await vi.advanceTimersByTimeAsync(2000);
    leo.open();
    await settle();
    expect(pages()).toHaveLength(2);
  });
});

describe('the connection', () => {
  it('leaves a drop to the browser, and loads nothing again', async () => {
    await connect();
    const asked = leo.asked.length;
    leo.drop();
    expect(store.get().connection).toBe('lost');
    leo.open();
    await settle();
    expect(store.get().connection).toBe('live');
    expect(leo.asked).toHaveLength(asked);
    expect(leo.streams).toHaveLength(1);
  });

  it('starts over when the stream cannot go on, and loads everything again', async () => {
    store.watchJob('14');
    await connect();
    leo.refuse();
    expect(store.get().connection).toBe('lost');
    answers['/api/jobs'] = [];
    await vi.advanceTimersByTimeAsync(2000);
    leo.open();
    await settle();
    expect(store.get()).toMatchObject({ connection: 'live', jobs: [] });
    expect(leo.asked.filter((path) => path === '/api/jobs/14')).toHaveLength(2);
  });

  it('starts over once when several answers fail', async () => {
    Object.assign(answers, { '/api/jobs': 500, '/api/templates': 500 });
    await connect();
    expect(store.get()).toMatchObject({ connection: 'lost', jobs: null });
    await vi.advanceTimersByTimeAsync(2000);
    expect(leo.streams).toHaveLength(2);
  });

  it('stops trying when the session has expired', async () => {
    await connect();
    answers['/api/health'] = 401;
    leo.refuse();
    await vi.advanceTimersByTimeAsync(60_000);
    expect(store.get().connection).toBe('expired');
    expect(leo.streams).toHaveLength(1);
  });

  it('ends when it is told to', async () => {
    await connect();
    leo.refuse();
    disconnect();
    await vi.advanceTimersByTimeAsync(60_000);
    expect(leo.streams).toHaveLength(1);
  });
});
