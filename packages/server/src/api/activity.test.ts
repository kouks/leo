import type { JobDetail } from '@leo/core/api';
import { must } from '@leo/core/assert';
import type { JobEvent } from '@leo/core/jobEvent';
import { jobState } from '@leo/core/jobState';
import { end, enter, started as begun, TEMPLATE } from '@leo/core/jobStateFixture';
import { afterEach, beforeEach, expect, it } from 'vitest';

import { activityOf as eventActivity } from './activity';
import { startApi } from './apiFixture';

let api: Awaited<ReturnType<typeof startApi>>;
beforeEach(async () => {
  api = await startApi();
});
afterEach(async () => {
  await api.close();
});

type WithoutId<Event> = Event extends JobEvent ? Omit<Event, 'jobId'> : never;

const append = (jobId: string, ...events: readonly WithoutId<JobEvent>[]) => {
  for (const event of events) api.log.append({ jobId, ...event });
};
/** What a job did, oldest first. */
const activityOf = async (id: string) =>
  (await api.get<JobDetail>(`/api/jobs/${id}`)).activity.toReversed();
/** Each line with the run it is part of. */
const linesOf = async (id: string) =>
  (await activityOf(id)).map(({ text, run }) => [run ? `${run.step} ${run.round}` : null, text]);

const started = (step: string) => ({ type: 'step_started', step }) as const;
const ended = (step: string, outcome: string, note?: string) =>
  ({ type: 'step_ended', step, outcome, ...(note !== undefined && { note }) }) as const;
const QUESTION = {
  kind: 'question',
  prompt: 'All rows?',
  choices: [{ id: 'yes', label: 'Yes' }],
} as const;

it('says how each run ended, and which ones sent the job back', async () => {
  const script = { checks: ['fail'], review: ['changes'], build: ['ok', 'ok', null] };
  const activity = await activityOf(await api.run(script));
  const ends = activity.flatMap(({ run, text, end }) =>
    end ? [[run?.step, run?.round, text, end.to, end.isBack]] : [],
  );
  expect(ends).toEqual([
    ['spec', 1, 'Done', 'build', false],
    ['build', 1, 'Done', 'checks', false],
    ['checks', 1, 'Failed', 'build', true],
    ['build', 2, 'Done', 'checks', false],
    ['checks', 2, 'Passed', 'review', false],
    ['review', 1, 'Changes requested', 'build', true],
  ]);
  expect(activity.at(-1)).toMatchObject({ run: { step: 'build', round: 3 } });
});

it('counts a step that leads to itself as back', () => {
  const { steps } = TEMPLATE;
  const again = { ...must(steps['checks'], 'The template has checks'), next: { fail: 'checks' } };
  const template = { ...TEMPLATE, steps: { ...steps, checks: again } };
  const job = jobState([begun(template), enter('build'), end('build', 'ok'), enter('checks')]);
  const event = { ...end('checks', 'fail'), seq: 5, at: '2026-01-05T12:38:00.000Z' };
  expect(eventActivity(job, event)?.end).toMatchObject({ to: 'checks', isBack: true });
});

it('has the note of a run on the line that ends it', async () => {
  const id = await api.run({ spec: [null] });
  append(id, { type: 'answered', answer: { choice: 'Yes' } }, ended('spec', 'ok'));
  append(id, started('build'), ended('build', 'ok', 'Added toCsv'), started('checks'));
  append(id, ended('checks', 'fail', '1 of 212 tests failed'));
  const ends = (await activityOf(id)).flatMap(({ end }) => end ?? []);
  expect(ends).toEqual([
    { outcome: 'ok', to: 'build', isBack: false, note: null },
    { outcome: 'ok', to: 'checks', isBack: false, note: 'Added toCsv' },
    { outcome: 'fail', to: 'build', isBack: true, note: '1 of 212 tests failed' },
  ]);
});

it('leads nowhere from the last step, and from an outcome that the template does not know', async () => {
  const endOf = async (id: string) => (await activityOf(id)).findLast(({ end }) => end)?.end;
  const last = { outcome: 'pass', to: null, isBack: false, note: null };
  expect(await endOf(await api.run({}))).toEqual(last);
  const unknown = { outcome: 'not_sure', to: null, isBack: false };
  const lost = await api.run({ spec: ['not_sure'] });
  expect(await endOf(lost)).toMatchObject(unknown);
  expect(await linesOf(lost)).toContainEqual(['spec 1', 'Not sure']);
});

it('keeps what is said in the run where it is said, and what happens to the job out of it', async () => {
  const id = await api.run({ spec: [null] });
  append(
    id,
    { type: 'answered', answer: { choice: 'Yes' } },
    { type: 'message', text: 'Keep it small' },
    { type: 'paused', reason: 'owner' },
    { type: 'message', text: 'Ask me first' },
    { type: 'resumed' },
    { type: 'step_queued', step: 'spec' },
    { type: 'slot_taken', step: 'spec' },
    { type: 'waiting', step: 'spec', reason: 'human', ask: QUESTION },
    { type: 'stopped' },
  );
  expect(await linesOf(id)).toEqual([
    ['spec 1', 'Started'],
    ['spec 1', 'Carry on like this?'],
    ['spec 1', 'You: Yes'],
    ['spec 1', 'You: Keep it small'],
    [null, 'Paused by you'],
    ['spec 1', 'You: Ask me first'],
    [null, 'Resumed'],
    ['spec 1', 'Waiting for a free agent'],
    ['spec 1', 'All rows?'],
    [null, 'Stopped by you'],
  ]);
});

it('has no run for what happens between two steps', async () => {
  const id = await api.run({ checks: ['fail', 'fail', 'fail'] });
  append(id, { type: 'answered', answer: { choice: 'another' } });
  append(id, { type: 'paused', reason: 'owner' }, { type: 'message', text: 'Look at the limiter' });
  append(id, { type: 'resumed' }, started('build'), { type: 'failed', reason: 'timeout' });
  expect((await linesOf(id)).slice(-8)).toEqual([
    ['checks 3', 'Failed'],
    [null, 'Build has had its 3 rounds. Give it another?'],
    [null, 'You: One more round'],
    [null, 'Paused by you'],
    [null, 'You: Look at the limiter'],
    [null, 'Resumed'],
    ['build 4', 'Started'],
    [null, 'Failed: Build ran out of time'],
  ]);
});

it('shows what Leo writes to an outside service, and where', () => {
  const parameters = { ticket: 'LIN-482', body: 'All done.\nSee the pull request.', labels: [] };
  const writing = { type: 'writing', service: 'Linear', action: 'Comment', parameters } as const;
  const event = { jobId: '1', type: 'step_event', step: 'build', event: writing } as const;
  const before = jobState([begun(), enter('build')]);
  expect(eventActivity(before, { ...event, seq: 3, at: '' })).toMatchObject({
    text: 'Linear: Comment',
    code: 'LIN-482, All done.',
  });
});
