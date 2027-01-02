import { createEngine } from '@leo/core/engine';
import { jobState } from '@leo/core/jobState';
import { expect, it } from 'vitest';

import { readTemplate } from '../leo';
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
  'Slug collisions': 'waiting: build',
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
  engine.carryOn();
  await engine.idle();
  expect(places(leo)).toEqual({
    ...OVER,
    'Invoice PDF footer': 'done: watch_ci',
    'Login rate limit': 'done: watch_ci',
    'Search bug': 'done: watch_ci',
    'CSV export': 'waiting: spec',
  });
  expect(leo.integrations.list().every(({ isEnabled }) => isEnabled)).toBe(true);
  const asks = engine.inbox().map(({ ask }) => [ask.kind, ask.prompt]);
  expect(asks).toEqual([
    ['question', 'Approve this change?'],
    ['permission', 'Run this command?'],
    ['question', 'Should the export include archived rows?'],
  ]);

  // Once answered, it goes on from there, and does not tell everything again.
  const [, permission] = engine.inbox();
  const before = leo.log.eventsOf('10').length;
  engine.resolve(permission?.id ?? '', { choice: 'always' });
  await engine.idle();
  expect(places(leo)).toMatchObject({ 'Slug collisions': 'done: watch_ci' });
  expect(leo.log.eventsOf('10').slice(before, before + 4)).toMatchObject([
    { type: 'answered' },
    { type: 'step_event', event: { type: 'plan' } },
    { type: 'step_event', event: { type: 'usage' } },
    { type: 'step_ended' },
  ]);

  // What sent it back goes along to the next round, and a step that is happy says nothing.
  const notes = leo.log.eventsOf('8').flatMap((event) => ('note' in event ? event.note : []));
  expect(notes).toEqual(['The limiter also counts successful logins', '1 of 212 tests failed']);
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
  engine.carryOn();
  const before = leo.log.eventsSince(0).length;
  await engine.close();
  expect(leo.log.eventsSince(0)).toHaveLength(before);
  leo.db.close();
});

it('has views of the owner’s own', async () => {
  const leo = await openFakeLeo();
  expect(leo.views.list().map(({ name }) => name)).toEqual(['acme/web', 'Sent back']);
  leo.db.close();
});

it('has changes and checks to show', async () => {
  const leo = await openFakeLeo();
  const limit = jobState(leo.log.eventsOf('8'));
  expect(limit.commit).toBe('made-up-2');
  const diffOf = async (from: string | null, to: string) =>
    (await leo.diffOf(limit, { from, to })).files.map((file) => [
      file.path,
      file.added,
      file.removed,
    ]);
  expect(await diffOf(null, 'made-up-2')).toEqual([
    ['src/auth/limiter.ts', 6, 2],
    ['src/routes/login.ts', 3, 0],
    ['test/limiter.test.ts', 2, 1],
  ]);
  // Each round of work has its own count, as its diff has.
  expect(await diffOf('made-up-1', 'made-up-2')).toEqual([['src/auth/limiter.ts', 6, 2]]);
  const counts = leo.log
    .eventsOf('8')
    .flatMap((event) => ('changes' in event ? event.changes : []));
  expect(counts).toEqual([
    { files: 3, added: 11, removed: 3 },
    { files: 1, added: 6, removed: 2 },
  ]);
  const checks = leo.log
    .eventsOf('8')
    .flatMap((event) => (event.type === 'step_ended' ? (event.checks ?? []) : []));
  expect(checks.map(({ name, exitCode }) => [name, exitCode])).toEqual([
    ['Tests', 0],
    ['Lint', 0],
    ['Types', 0],
    ['Tests', 1],
    ['Lint', 0],
    ['Types', 0],
  ]);
  leo.db.close();
});

it('plays a job that the owner starts', async () => {
  const leo = await openFakeLeo(0);
  const engine = createEngine(leo);
  const ticket = [{ ref: 'LIN-490', title: 'Search bug' }];
  const template = readTemplate('implement-feature');
  const id = engine.startJob(template, { ticket }, { approve: ['spec'] });
  await engine.idle();
  expect(engine.inbox().find(({ jobId }) => jobId === id)?.ask.kind).toBe('plan');
  await engine.close();
  leo.db.close();
});
