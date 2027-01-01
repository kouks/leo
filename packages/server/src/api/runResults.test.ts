import type { JobDetail, JobDiff, JobSummary, TemplateSummary } from '@leo/core/api';
import type { JobEvent } from '@leo/core/jobEvent';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { startApi } from './apiFixture';

let api: Awaited<ReturnType<typeof startApi>>;
beforeEach(async () => {
  api = await startApi();
});
afterEach(async () => {
  await api.close();
});

type WithoutId<Event> = Event extends JobEvent ? Omit<Event, 'jobId'> : never;

/** Returns the `seq` of the last one. */
const append = (jobId: string, ...events: readonly WithoutId<JobEvent>[]): number =>
  Math.max(...events.map((event) => api.log.append({ jobId, ...event }).seq));
const detail = (id: string) => api.get<JobDetail>(`/api/jobs/${id}`);

const started = (step: string) => ({ type: 'step_started', step }) as const;
const ended = (step: string, outcome: string, left: object = {}) =>
  ({ type: 'step_ended', step, outcome, ...left }) as const;
const lint = (exitCode: number) => ({ name: 'Lint', exitCode, durationMs: 900, output: '' });

const FIRST = { files: 2, added: 57, removed: 9 };
const SECOND = { files: 1, added: 1, removed: 1 };

/** A job that waits in its first step. */
const begin = async () => {
  const id = await api.run({ spec: [null] });
  append(id, { type: 'answered', answer: { choice: 'Yes' } });
  return id;
};

/** A job that its checks sent back once. Returns the `seq` that ended each run, in order. */
const buildTwice = async () => {
  const id = await begin();
  const [failed, passed] = [[lint(1)], [lint(0)]];
  const runs = [
    append(id, ended('spec', 'ok', { commit: 'base', spec: 'Export the table.' })),
    append(id, started('build'), ended('build', 'ok', { commit: 'one', changes: FIRST })),
    append(id, started('checks'), ended('checks', 'fail', { commit: 'one', checks: failed })),
    append(id, started('build'), ended('build', 'ok', { commit: 'two', changes: SECOND })),
    append(id, started('checks'), ended('checks', 'pass', { commit: 'two', checks: passed })),
  ];
  return { id, runs };
};

describe('what each run made', () => {
  it('is on the line that ends it', async () => {
    const { id, runs } = await buildTwice();
    const ends = (await detail(id)).activity
      .toReversed()
      .flatMap(({ seq, run, end }) =>
        end ? [[seq, run?.step, end.spec, end.checks, end.changes]] : [],
      );
    const [spec, build, checks, again, passed] = runs;
    expect(ends).toEqual([
      [spec, 'spec', [{ kind: 'text', text: 'Export the table.' }], undefined, undefined],
      [build, 'build', undefined, undefined, FIRST],
      [checks, 'checks', undefined, [lint(1)], undefined],
      [again, 'build', undefined, undefined, SECOND],
      [passed, 'checks', undefined, [lint(0)], undefined],
    ]);
  });

  it('can be looked at, and so can all that the job changed', async () => {
    const { id, runs } = await buildTwice();
    // The stand-in names the commits that it was asked for.
    const between = async (query: string) =>
      (await api.get<JobDiff>(`/api/jobs/${id}/diff${query}`)).files[0]?.path;
    expect(await between(`?run=${runs[1]}`)).toBe('1: base to one');
    expect(await between(`?run=${runs[3]}`)).toBe('1: one to two');
    expect(await between('')).toBe('1: null to two');
  });

  it('begins where the job did when no step has ended before', async () => {
    const id = await begin();
    const end = append(id, ended('spec', 'ok', { commit: 'one', changes: FIRST }));
    const { files } = await api.get<JobDiff>(`/api/jobs/${id}/diff?run=${end}`);
    expect(files[0]?.path).toBe('1: null to one');
  });

  it('is refused for anything but a run of the job that changed something', async () => {
    const { id, runs } = await buildTwice();
    const other = await begin();
    const [spec = 0, build = 0, checks = 0] = runs;
    const ask = async (job: string, run: number | string) =>
      (await api.ask(`/api/jobs/${job}/diff?run=${run}`)).status;
    expect(await ask(id, build)).toBe(200);
    for (const run of [spec, checks, build - 1, 9999, -1, '', 'one', 'base..two']) {
      expect([run, await ask(id, run)]).toEqual([run, 404]);
    }
    expect(await ask(other, build)).toBe(404);
  });
});

describe('what the owner said', () => {
  it('is told apart from what the job did', async () => {
    const id = await begin();
    append(id, { type: 'message', text: 'Keep it small' }, ended('spec', 'ok'));
    const { activity } = await detail(id);
    expect(activity.map(({ text, isFromOwner }) => [text, isFromOwner])).toEqual([
      ['Done', undefined],
      ['You: Keep it small', true],
      ['You: Yes', true],
      ['Carry on like this?', undefined],
      ['Started', undefined],
    ]);
  });

  it('is unread until an agent has read it', async () => {
    const id = await begin();
    const unread = async () => (await detail(id)).unread;
    const say = (text: string) => append(id, { type: 'message', text });
    const read = (messages: number) => {
      append(id, { type: 'step_event', step: 'spec', event: { type: 'read', messages } });
    };
    expect(await unread()).toEqual([]);
    const [first, second] = [say('One'), say('Two')];
    expect(await unread()).toEqual([first, second]);
    read(1);
    expect(await unread()).toEqual([second]);
    const third = say('Three');
    expect(await unread()).toEqual([second, third]);
    read(2);
    expect(await unread()).toEqual([]);
  });
});

it('says a few words about each step, and no more than that', async () => {
  const about = {
    spec: 'Opus',
    build: 'Sonnet',
    checks: 'Tests, Lint, Types',
    review: 'Opus',
    evaluate: undefined,
    your_review: undefined,
    open_pr: 'github',
    watch_ci: 'github',
  };
  const wordsOf = ({ steps }: Pick<TemplateSummary, 'steps'>) =>
    Object.fromEntries(steps.map((step) => [step.key, step.about]));
  const [template] = await api.get<readonly TemplateSummary[]>('/api/templates');
  expect(template && wordsOf(template)).toEqual(about);
  const id = await begin();
  expect(wordsOf(await detail(id))).toEqual(about);
  const [job] = await api.get<readonly JobSummary[]>('/api/jobs');
  expect(JSON.stringify(job)).not.toContain('npm');
});
