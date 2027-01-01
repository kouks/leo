import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { afterEach, describe, expect, it, vi } from 'vitest';

import { openDatabase } from './database';
import { ASK } from './engineFixture';
import { createEventLog, type LoggedEvent } from './eventLog';
import type { JobEvent } from './jobEvent';

const STARTED: JobEvent = {
  jobId: 'one',
  type: 'started',
  template: {
    name: 'ask',
    title: 'Ask',
    inputs: { ticket: { type: 'linear.ticket', required: true } },
    limits: { max_rounds: 3, step_timeout_min: 30 },
    steps: {
      ask: {
        use: {
          id: 'your-review',
          revision: 7,
          definition: {
            id: 'your-review',
            name: 'Your review',
            type: 'human',
            outcomes: ['approve'],
            prompt: 'Is “this” fine?\n',
          },
        },
        next: { approve: 'done' },
      },
    },
  },
  inputs: { ticket: [{ ref: 'LIN-482', title: 'CSV export' }] },
};

/** One of each, for job `one`. */
const EVENTS: readonly JobEvent[] = [
  STARTED,
  { jobId: 'one', type: 'step_started', step: 'ask' },
  { jobId: 'one', type: 'step_event', step: 'ask', event: { type: 'output', text: 'hm' } },
  { jobId: 'one', type: 'waiting', step: 'ask', reason: 'human', ask: ASK },
  { jobId: 'one', type: 'answered', answer: { text: 'The active ones' } },
  { jobId: 'one', type: 'paused', reason: 'usage_limit', until: '2026-01-05T14:10:00.000Z' },
  { jobId: 'one', type: 'resumed' },
  { jobId: 'one', type: 'step_ended', step: 'ask', outcome: 'approve' },
  { jobId: 'one', type: 'stopped' },
  { jobId: 'one', type: 'failed', reason: 'no such step' },
  { jobId: 'one', type: 'done' },
];

/** A clock that moves one second per reading. */
const clock = () => {
  let seconds = 0;
  return () => new Date(Date.UTC(2027, 0, 1, 0, 0, seconds++));
};

const openLog = (file = ':memory:') => {
  const db = openDatabase(file);
  return { db, log: createEventLog(db, clock()) };
};

const folders: string[] = [];

afterEach(() => {
  for (const folder of folders.splice(0)) rmSync(folder, { recursive: true });
});

describe('append', () => {
  it('numbers and dates events across jobs', () => {
    const { log } = openLog();
    expect(log.append({ jobId: 'one', type: 'resumed' })).toEqual({
      jobId: 'one',
      type: 'resumed',
      seq: 1,
      at: '2027-01-01T00:00:00.000Z',
    });
    expect(log.append({ jobId: 'two', type: 'done' })).toMatchObject({
      seq: 2,
      at: '2027-01-01T00:00:01.000Z',
    });
  });
});

describe('eventsOf', () => {
  it('returns every kind of event as it was appended', () => {
    const { log } = openLog();
    const appended = EVENTS.map((event) => log.append(event));
    expect(log.eventsOf('one')).toEqual(appended);
    expect(appended).toMatchObject(EVENTS);
  });

  it('leaves out other jobs', () => {
    const { log } = openLog();
    log.append({ jobId: 'one', type: 'resumed' });
    log.append({ jobId: 'two', type: 'resumed' });
    log.append({ jobId: 'one', type: 'done' });
    expect(log.eventsOf('one').map(({ seq }) => seq)).toEqual([1, 3]);
    expect(log.eventsOf('three')).toEqual([]);
  });
});

describe('eventsSince', () => {
  it('returns what came after, from every job', () => {
    const { log } = openLog();
    for (const jobId of ['one', 'two', 'three']) log.append({ jobId, type: 'done' });
    expect(log.eventsSince(1).map(({ jobId }) => jobId)).toEqual(['two', 'three']);
    expect(log.eventsSince(0)).toHaveLength(3);
    expect(log.eventsSince(3)).toEqual([]);
  });
});

describe('subscribe', () => {
  it('passes on each event once it is stored, until unsubscribed', () => {
    const { log } = openLog();
    const stored: LoggedEvent[][] = [];
    const listener = vi.fn(() => {
      stored.push([...log.eventsSince(0)]);
    });
    const unsubscribe = log.subscribe(listener);
    const first = log.append({ jobId: 'one', type: 'resumed' });
    unsubscribe();
    log.append({ jobId: 'one', type: 'done' });
    expect(listener.mock.calls).toEqual([[first]]);
    expect(stored).toEqual([[first]]);
  });
});

describe('a file database', () => {
  it('keeps its events when it is opened again', () => {
    const folder = mkdtempSync(path.join(tmpdir(), 'leo-'));
    folders.push(folder);
    const file = path.join(folder, 'leo.db');

    const before = openLog(file);
    const appended = EVENTS.map((event) => before.log.append(event));
    before.db.close();

    const after = openLog(file);
    expect(after.log.eventsOf('one')).toEqual(appended);
    expect(after.log.append({ jobId: 'two', type: 'done' }).seq).toBe(EVENTS.length + 1);
    after.db.close();
  });
});
