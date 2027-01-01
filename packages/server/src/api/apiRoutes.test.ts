import type { JobDetail, JobSummary, TemplateSummary } from '@leo/core/api';
import { createEngine } from '@leo/core/engine';
import type { StepEvent } from '@leo/core/executor';
import { type FakeScript, fakeExecutors } from '@leo/core/fakeExecutors';
import { FAKE_SCENARIOS } from '@leo/core/fakeScenarios';
import type { Job } from '@leo/core/job';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { type HttpServer, startHttpServer } from '../http/httpServer';
import { openLeo, readTemplate } from '../leo';
import { apiRoutes } from './apiRoutes';

const INPUTS: Job['inputs'] = {
  repo: [{ ref: 'acme/web', title: 'acme/web' }],
  ticket: [{ ref: 'LIN-482', title: 'CSV export' }],
};
const TEMPLATE = { name: 'implement-feature', title: 'Implement a feature' };

let leo: ReturnType<typeof openLeo>;
let server: HttpServer;
let cookie = '';

beforeEach(async () => {
  leo = openLeo(':memory:');
  const complain = (line: string) => {
    throw new Error(line);
  };
  server = await startHttpServer({ port: 0, webDir: '', routes: apiRoutes(leo), complain });
  const { headers } = await fetch(server.link, { redirect: 'manual' });
  cookie = headers.get('set-cookie')?.split(';')[0] ?? '';
});
afterEach(async () => {
  await server.close();
  leo.db.close();
});

/** Runs a job until it is over or needs the owner. Returns its id. */
const run = async (script: FakeScript, inputs = INPUTS, said: readonly StepEvent[] = []) => {
  const fake = fakeExecutors(script);
  const agent = {
    async *run(context: Parameters<typeof fake.agent.run>[0]) {
      yield* said;
      yield* fake.agent.run(context);
    },
  };
  const engine = createEngine({ ...leo, executors: { ...fake, agent } });
  const id = engine.startJob(readTemplate('implement-feature'), inputs);
  await engine.idle();
  return id;
};

const ask = (target: string, headers = { cookie }) =>
  fetch(new URL(target, server.link), { headers });
const get = async <T>(target: string) => (await (await ask(target)).json()) as T;
const detail = (id: string) => get<JobDetail>(`/api/jobs/${id}`);
/** What a job did, oldest first. */
const lines = async (id: string) => (await detail(id)).activity.map(({ text }) => text).reverse();

it('lists each template with its steps in order', async () => {
  const [template, ...others] = await get<readonly TemplateSummary[]>('/api/templates');
  expect(others).toEqual([]);
  expect(template).toMatchObject(TEMPLATE);
  expect(template?.steps).toHaveLength(8);
  expect(template?.steps.slice(4, 6)).toEqual([
    { key: 'evaluate', name: 'Evaluate', type: 'gate' },
    { key: 'your_review', name: 'Your review', type: 'human' },
  ]);
});

describe('the list of jobs', () => {
  it('says where a job is, what it is about and what it needs', async () => {
    await run(FAKE_SCENARIOS.sensitive);
    const jobs = await get<readonly JobSummary[]>('/api/jobs');
    expect(jobs).toEqual([
      {
        id: '1',
        status: 'waiting',
        currentStep: 'your_review',
        name: 'CSV export',
        source: 'LIN-482',
        template: TEMPLATE,
        round: 1,
        maxRounds: 3,
        waitingOn: { kind: 'review', ask: 'Approve this change?' },
        startedAt: leo.log.eventsOf('1')[0]?.at,
        updatedAt: leo.log.eventsOf('1').at(-1)?.at,
        seq: leo.log.eventsOf('1').at(-1)?.seq,
      },
    ]);
  });

  it('names a job without inputs after its template', async () => {
    await run(FAKE_SCENARIOS.sensitive, {});
    const [job] = await get<readonly JobSummary[]>('/api/jobs');
    expect(job).toMatchObject({ name: 'Implement a feature', source: null });
  });

  it.each([
    [FAKE_SCENARIOS['round-limit'], 'Build has had its 3 rounds. Give it another?', 3],
    [{ checks: ['fail'], build: ['ok', null] }, 'Build has a question', 2],
  ])('asks a question for %o', async (script, question, round) => {
    await run(script);
    const [job] = await get<readonly JobSummary[]>('/api/jobs');
    expect(job).toMatchObject({ round, waitingOn: { kind: 'question', ask: question } });
  });

  it('keeps finished jobs apart, the last to finish first', async () => {
    const [waiting, done, failed, paused] = [
      await run(FAKE_SCENARIOS.sensitive),
      await run({}),
      await run({ spec: ['lost'] }),
      await run(FAKE_SCENARIOS.sensitive),
    ];
    const idsAt = async (target: string) =>
      (await get<readonly JobSummary[]>(target)).map(({ id, status }) => [id, status]);
    expect(await idsAt('/api/jobs')).toEqual([
      [paused, 'waiting'],
      [waiting, 'waiting'],
    ]);
    leo.log.append({ jobId: waiting, type: 'stopped' });
    expect(await idsAt('/api/jobs')).toEqual([[paused, 'waiting']]);
    expect(await idsAt('/api/jobs?finished=true')).toEqual([
      [waiting, 'stopped'],
      [failed, 'failed'],
      [done, 'done'],
    ]);
  });
});

describe('one job', () => {
  it('has its inputs in the template’s order, and its own steps', async () => {
    const { inputs, steps, summary, spec } = await detail(await run({}));
    expect(inputs).toEqual([
      { type: 'linear.ticket', ref: 'LIN-482', title: 'CSV export' },
      { type: 'github.repository', ref: 'acme/web', title: 'acme/web' },
    ]);
    expect(steps[0]).toEqual({ key: 'spec', name: 'Spec', type: 'agent' });
    expect(summary).toMatchObject({ id: '1', status: 'done', waitingOn: null });
    expect(spec).toBeNull();
  });

  it('tells what it did in words', async () => {
    expect(await lines(await run(FAKE_SCENARIOS.sensitive))).toEqual([
      'Spec, round 1',
      'Spec done',
      'Build, round 1',
      'Build done',
      'Checks passed',
      'Review, round 1',
      'Review done',
      'Evaluate: sensitive',
      'Your review: waiting for you',
    ]);
  });

  it('says which step sent it back, and why', async () => {
    const id = await run(FAKE_SCENARIOS['checks-fail']);
    const told = await lines(id);
    expect((await detail(id)).summary.round).toBe(2);
    expect(told).toContain('Checks failed');
    expect(told).toContain('Build, round 2. From Checks');
    expect(told.at(-1)).toBe('Done');
    expect(told.filter((line) => line.startsWith('Review, round'))).toEqual(['Review, round 1']);
  });

  it('shows what an agent said, its code apart, newest first', async () => {
    const said = { type: 'output', text: 'Running', code: 'npm test' } as const;
    const id = await run({ spec: [null] }, INPUTS, [said, { type: 'output', text: 'Read it' }]);
    const at = expect.any(String) as string;
    expect((await detail(id)).activity).toEqual([
      { seq: 5, at, text: 'Spec: waiting for you' },
      { seq: 4, at, text: 'Read it' },
      { seq: 3, at, text: 'Running', code: 'npm test' },
      { seq: 2, at, text: 'Spec, round 1' },
    ]);
  });

  it('shows the notes steps leave: the spec, and why the job went back', async () => {
    const id = await run({ spec: [null] });
    const step = (key: string, outcome: string, note?: string) => {
      leo.log.append({ jobId: id, type: 'step_ended', step: key, outcome, ...(note && { note }) });
    };
    leo.log.append({ jobId: id, type: 'resumed' });
    step('spec', 'ok', 'Export the table.\nAll of it.\n\n- As CSV\n* Streamed\n2. In order');
    leo.log.append({ jobId: id, type: 'step_started', step: 'build' });
    step('build', 'ok', '- not a spec');
    leo.log.append({ jobId: id, type: 'step_started', step: 'checks' });
    step('checks', 'fail', '1 of 212 tests failed');
    leo.log.append({ jobId: id, type: 'step_started', step: 'build' });
    leo.log.append({ jobId: id, type: 'paused', reason: 'usage_limit' });

    const { spec } = await detail(id);
    expect(spec).toEqual({
      lead: 'Export the table. All of it.',
      points: ['As CSV', 'Streamed', 'In order'],
    });
    expect((await lines(id)).slice(-2)).toEqual([
      'Build, round 2. From Checks: 1 of 212 tests failed',
      'Paused at the usage limit',
    ]);
  });

  it('is a 404 in JSON when there is none', async () => {
    const response = await ask('/api/jobs/99');
    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ error: 'There is no such job.' });
  });

  it('gives away no prompts, commands or step definitions', async () => {
    const body = JSON.stringify(await detail(await run(FAKE_SCENARIOS['round-limit'])));
    for (const secret of ['instructions', 'Turn the ticket', 'definition', 'command', 'globs']) {
      expect(body).not.toContain(secret);
    }
  });
});

it.each(['/api/templates', '/api/jobs', '/api/jobs/1'])('needs the cookie for %s', async (path) => {
  expect((await ask(path, { cookie: '' })).status).toBe(401);
});
