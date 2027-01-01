import { createEngine } from '@leo/core/engine';
import { jobState } from '@leo/core/jobState';
import { expect, it } from 'vitest';

import { openFakeLeo } from './fakeLeo';

type FakeLeo = Awaited<ReturnType<typeof openFakeLeo>>;

/** Where each job is, by name. */
const places = ({ log }: FakeLeo) => {
  const jobs = Map.groupBy(log.eventsSince(0), ({ jobId }) => jobId);
  return Object.fromEntries(
    [...jobs.values()].map((events) => {
      const { status, currentStep, inputs } = jobState(events);
      return [String(inputs['ticket']?.[0]?.title), `${status}: ${currentStep}`];
    }),
  );
};

const OVER = {
  'Email digest': 'done: watch_ci',
  'Team invites': 'failed: build',
  'Avatar upload': 'stopped: review',
  'Date filter': 'done: watch_ci',
  'Dark mode settings': 'waiting: your_review',
  'Password reset': 'paused: build',
};

it('starts with jobs in every state, and moves the running ones to their end', async () => {
  const leo = await openFakeLeo(0);
  expect(places(leo)).toEqual({
    ...OVER,
    'Invoice PDF footer': 'running: watch_ci',
    'Login rate limit': 'running: build',
    'Search bug': 'running: review',
    'CSV export': 'running: spec',
  });

  const engine = createEngine(leo);
  engine.resume();
  await engine.idle();
  expect(places(leo)).toEqual({
    ...OVER,
    'Invoice PDF footer': 'done: watch_ci',
    'Login rate limit': 'done: watch_ci',
    'Search bug': 'done: watch_ci',
    'CSV export': 'waiting: spec',
  });
  // What the checks had to say goes along to the next round.
  const notes = leo.log.eventsOf('8').map((event) => ('note' in event ? event.note : undefined));
  expect(notes).toContain('1 of 212 tests failed');
  leo.db.close();
});

it('has its past in the past, in order', async () => {
  const leo = await openFakeLeo();
  const events = leo.log.eventsSince(0);
  const ages = events.map(({ at }) => (Date.now() - Date.parse(at)) / 60_000);
  expect(Math.min(...ages)).toBeGreaterThanOrEqual(0);
  expect(ages[0]).toBeCloseTo(29 * 60 - 1, 0);
  for (const own of Map.groupBy(events, ({ jobId }) => jobId).values()) {
    const times = own.map(({ at }) => at);
    expect(times).toEqual(times.toSorted());
  }
  leo.db.close();
});

it('stands still once it is closed', async () => {
  const leo = await openFakeLeo(60_000);
  const engine = createEngine(leo);
  engine.resume();
  const before = leo.log.eventsSince(0).length;
  await engine.close();
  expect(leo.log.eventsSince(0)).toHaveLength(before);
  leo.db.close();
});
