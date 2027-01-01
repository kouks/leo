import { rmSync } from 'node:fs';

import type { FinishedJobs, JobDetail, JobSummary, TemplateSummary } from '@leo/core/api';
import type { Ask } from '@leo/core/ask';
import { FAKE_SCENARIOS } from '@leo/core/fakeScenarios';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { makeRepository } from '../git/gitFixture';
import { startApi } from './apiFixture';

const TEMPLATE = { name: 'implement-feature', title: 'Implement a feature' };
const TICKET = {
  type: 'linear.ticket',
  ref: 'LIN-482',
  title: 'CSV export',
  url: 'https://linear.app/acme/issue/LIN-482',
};

let api: Awaited<ReturnType<typeof startApi>>;
beforeEach(async () => {
  api = await startApi();
});
afterEach(async () => {
  await api.close();
});

const detail = (id: string) => api.get<JobDetail>(`/api/jobs/${id}`);
/** What a job did, oldest first. */
const lines = async (id: string) => (await detail(id)).activity.map(({ text }) => text).reverse();

it('lists each template with its steps in order', async () => {
  const [template, ...others] = await api.get<readonly TemplateSummary[]>('/api/templates');
  expect(others).toEqual([]);
  expect(template).toMatchObject(TEMPLATE);
  expect(template?.steps).toHaveLength(8);
  expect(template?.steps.slice(4, 6)).toEqual([
    { key: 'evaluate', name: 'Evaluate', type: 'gate' },
    { key: 'your_review', name: 'Your review', type: 'human' },
  ]);
});

it('stops a job, and knows when there is none', async () => {
  const id = await api.run({ spec: [null] });
  expect((await api.post(`/api/jobs/${id}/stop`, {})).status).toBe(204);
  expect((await api.post('/api/jobs/99/stop', {})).status).toBe(404);
  expect(api.stopped).toEqual([id]);
});

describe('the list of jobs', () => {
  it('says where a job is, what it is about and what it needs', async () => {
    await api.run(FAKE_SCENARIOS.sensitive);
    const jobs = await api.get<readonly JobSummary[]>('/api/jobs');
    expect(jobs).toEqual([
      {
        id: '1',
        status: 'waiting',
        currentStep: 'your_review',
        commit: null,
        name: 'CSV export',
        source: TICKET,
        template: TEMPLATE,
        round: 1,
        maxRounds: 3,
        waitingOn: { kind: 'question', ask: 'Approve this change?' },
        tokens: 0,
        startedAt: api.log.eventsOf('1')[0]?.at,
        updatedAt: api.log.eventsOf('1').at(-1)?.at,
        seq: api.log.eventsOf('1').at(-1)?.seq,
      },
    ]);
  });

  it('names a job without inputs after its template', async () => {
    await api.run(FAKE_SCENARIOS.sensitive, { inputs: {} });
    const [job] = await api.get<readonly JobSummary[]>('/api/jobs');
    expect(job).toMatchObject({ name: 'Implement a feature', source: null });
  });

  it.each([
    [FAKE_SCENARIOS['round-limit'], 'Build has had its 3 rounds. Give it another?', 3],
    [{ checks: ['fail'], build: ['ok', null] }, 'Carry on like this?', 2],
  ])('asks a question for %o', async (script, question, round) => {
    await api.run(script);
    const [job] = await api.get<readonly JobSummary[]>('/api/jobs');
    expect(job).toMatchObject({ round, waitingOn: { kind: 'question', ask: question } });
  });

  it('keeps finished jobs apart, the last to finish first', async () => {
    const [waiting, done, failed, paused] = [
      await api.run(FAKE_SCENARIOS.sensitive),
      await api.run({}),
      await api.run({ spec: ['lost'] }),
      await api.run(FAKE_SCENARIOS.sensitive),
    ];
    const idsAt = async (target: string) =>
      (await api.get<readonly JobSummary[]>(target)).map(({ id, status }) => [id, status]);
    expect(await idsAt('/api/jobs')).toEqual([
      [paused, 'waiting'],
      [waiting, 'waiting'],
    ]);
    api.log.append({ jobId: waiting, type: 'stopped' });
    expect(await idsAt('/api/jobs')).toEqual([[paused, 'waiting']]);
    const { jobs, hasMore } = await api.get<FinishedJobs>('/api/jobs?finished=true');
    expect(jobs.map(({ id, status }) => [id, status])).toEqual([
      [waiting, 'stopped'],
      [failed, 'failed'],
      [done, 'done'],
    ]);
    expect(hasMore).toBe(false);
  });

  it('gives the finished ones a page at a time', async () => {
    for (let count = 0; count < 51; count += 1) {
      api.log.append({ jobId: await api.run({ spec: [null] }), type: 'stopped' });
    }
    const first = await api.get<FinishedJobs>('/api/jobs?finished=true');
    expect(first.jobs.map(({ id }) => id)).toEqual(
      Array.from({ length: 50 }, (_, index) => String(51 - index)),
    );
    expect(first.hasMore).toBe(true);
    const before = first.jobs.at(-1)?.seq ?? 0;
    const second = await api.get<FinishedJobs>(`/api/jobs?finished=true&before=${before}`);
    expect(second.jobs.map(({ id }) => id)).toEqual(['1']);
    expect(second.hasMore).toBe(false);
    const newest = first.jobs[0]?.seq ?? 0;
    const full = await api.get<FinishedJobs>(`/api/jobs?finished=true&before=${newest}`);
    expect(full.jobs).toHaveLength(50);
    expect(full.hasMore).toBe(false);
  });
});

describe('one job', () => {
  it('has its inputs in the template’s order, and its own steps', async () => {
    const { inputs, steps, summary, spec } = await detail(await api.run({}));
    expect(inputs).toEqual([
      TICKET,
      { type: 'github.repository', ref: 'acme/web', title: 'acme/web' },
    ]);
    expect(steps[0]).toEqual({ key: 'spec', name: 'Spec', type: 'agent' });
    expect(summary).toMatchObject({ id: '1', status: 'done', waitingOn: null });
    expect(spec).toBeNull();
  });

  it('has the results of the last checks, and the diff to its last commit', async () => {
    const check = { name: 'Lint', exitCode: 1, durationMs: 900, output: 'No semicolon' };
    const found = [
      { checks: [check], commit: 'abc1' },
      { checks: [{ ...check, exitCode: 0, output: '' }], commit: 'abc2' },
    ];
    const id = await api.run(FAKE_SCENARIOS['checks-fail'], { found });
    const { checks, summary } = await detail(id);
    expect(checks).toEqual(found[1]?.checks);
    expect(summary.commit).toBe('abc2');
    // The stand-in says so only for this job's last commit.
    expect(await api.get(`/api/jobs/${id}/diff`)).toEqual({ files: [], isCut: true });
  });

  it('has no checks and no changes before the first', async () => {
    const id = await api.run({ spec: [null] });
    expect((await detail(id)).checks).toEqual([]);
    expect(await api.get(`/api/jobs/${id}/diff`)).toEqual({ files: [], isCut: false });
    expect((await api.ask('/api/jobs/99/diff')).status).toBe(404);
  });

  it('tells what it did in words', async () => {
    expect(await lines(await api.run(FAKE_SCENARIOS.sensitive))).toEqual([
      'Spec, round 1',
      'Spec done',
      'Build, round 1',
      'Build done',
      'Checks passed',
      'Review, round 1',
      'Review done',
      'Evaluate: sensitive',
      'Your review: Approve this change?',
    ]);
  });

  it('says which step sent it back, and why', async () => {
    const id = await api.run(FAKE_SCENARIOS['checks-fail']);
    const told = await lines(id);
    expect((await detail(id)).summary.round).toBe(2);
    expect(told).toContain('Checks failed');
    expect(told).toContain('Build, round 2. From Checks');
    expect(told.at(-1)).toBe('Done');
    expect(told.filter((line) => line.startsWith('Review, round'))).toEqual(['Review, round 1']);
  });

  it('shows what an agent said, its code apart, newest first', async () => {
    const said = { type: 'output', text: 'Running', code: 'npm test' } as const;
    const id = await api.run(
      { spec: [null] },
      { said: [{ type: 'session', id: 'abc' }, said, { type: 'output', text: 'Read it' }] },
    );
    const at = expect.any(String) as string;
    expect((await detail(id)).activity).toEqual([
      { seq: 6, at, text: 'Spec: Carry on like this?' },
      { seq: 5, at, text: 'Read it' },
      { seq: 4, at, text: 'Running', code: 'npm test' },
      { seq: 2, at, text: 'Spec, round 1' },
    ]);
  });

  it('shows the notes steps leave: the spec, and why the job went back', async () => {
    const id = await api.run({ spec: [null] });
    const step = (key: string, outcome: string, left: { spec?: string; note?: string }) => {
      api.log.append({ jobId: id, type: 'step_ended', step: key, outcome, ...left });
    };
    api.log.append({ jobId: id, type: 'answered', answer: { choice: 'Yes' } });
    step('spec', 'ok', { spec: 'Export the table.', note: 'Wrote it' });
    api.log.append({ jobId: id, type: 'step_started', step: 'build' });
    step('build', 'ok', { note: '- not a spec' });
    api.log.append({ jobId: id, type: 'step_started', step: 'checks' });
    step('checks', 'fail', { note: '1 of 212 tests failed' });
    api.log.append({ jobId: id, type: 'step_started', step: 'build' });
    api.log.append({ jobId: id, type: 'paused', reason: 'usage_limit' });

    const { spec } = await detail(id);
    expect(spec).toEqual([{ kind: 'text', text: 'Export the table.' }]);
    expect((await lines(id)).slice(-2)).toEqual([
      'Build, round 2. From Checks: 1 of 212 tests failed',
      'Paused at the usage limit',
    ]);
  });

  it('names the step that took too long', async () => {
    const id = await api.run({ spec: [null] });
    api.log.append({ jobId: id, type: 'answered', answer: { choice: 'Yes' } });
    api.log.append({ jobId: id, type: 'step_restarted', step: 'spec' });
    api.log.append({ jobId: id, type: 'failed', reason: 'timeout' });
    expect((await lines(id)).slice(-2)).toEqual(['You: Yes', 'Failed: Spec ran out of time']);
  });

  it('shows the command that an agent wants to run', async () => {
    const ask: Ask = {
      kind: 'permission',
      prompt: 'Run this command?',
      code: 'make\nmake install',
      rule: 'make',
      choices: [{ id: 'once', label: 'Allow once' }],
    };
    const said = [{ type: 'waiting', ask }] as const;
    const id = await api.run({}, { said });
    const last = async () => (await detail(id)).activity[0];
    expect(await last()).toMatchObject({ text: 'Spec: Run this command?', code: 'make' });
    api.log.append({ jobId: id, type: 'answered', answer: { choice: 'always' } });
    expect(await last()).toMatchObject({ text: 'You: Always allow Spec to run', code: 'make' });
  });

  it.each([
    [{ choice: 'approve' }, 'You: Approve'],
    [{ choice: 'changes', note: 'Keep the old route' }, 'You: Changes. Keep the old route'],
    [{ text: 'Only the active ones' }, 'You: Only the active ones'],
  ])('says what the owner answered: %o', async (answer, line) => {
    const id = await api.run(FAKE_SCENARIOS.sensitive);
    api.log.append({ jobId: id, type: 'answered', answer });
    expect((await lines(id)).at(-1)).toBe(line);
  });

  it('adds up what its sessions used, each as far as it last said', async () => {
    const used = (session: string, tokens: number) => ({ type: 'usage', session, tokens }) as const;
    // Each agent says the same: spec, build and review.
    const said = [used('one', 1200), used('two', 50), used('one', 2000)];
    const { summary, activity } = await detail(await api.run({}, { said }));
    expect(summary.tokens).toBe(2050);
    expect(activity.map(({ text }) => text).join()).not.toContain('1200');
  });

  it('is a 404 in JSON when there is none', async () => {
    const response = await api.ask('/api/jobs/99');
    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ error: 'There is no such job.' });
  });

  it('gives away no prompts, commands or step definitions', async () => {
    const body = JSON.stringify(await detail(await api.run(FAKE_SCENARIOS['round-limit'])));
    for (const secret of ['instructions', 'inputs folder', 'definition', 'command', 'globs']) {
      expect(body).not.toContain(secret);
    }
  });
});

it('starts a job, and answers with its id', async () => {
  const { folder, repository } = makeRepository();
  const job = { template: 'implement-feature', repository, name: 'CSV export', task: 'Export it' };
  const response = await api.post('/api/jobs', job);
  expect(response.status).toBe(201);
  expect(await response.json()).toEqual({ id: '1' });
  expect((await api.post('/api/jobs', { ...job, name: '' })).status).toBe(400);
  expect(api.jobs).toEqual([job]);
  rmSync(folder, { recursive: true });
});

it.each(['/api/templates', '/api/jobs', '/api/jobs/1', '/api/events'])(
  'needs the cookie for %s',
  async (path) => {
    expect((await api.ask(path, { cookie: '' })).status).toBe(401);
  },
);
