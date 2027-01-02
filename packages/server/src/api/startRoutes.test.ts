import { rmSync } from 'node:fs';

import type { JobDetail } from '@leo/core/api';
import type { Problem } from '@leo/core/problem';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { makeRepository } from '../git/gitFixture';
import { startApi } from './apiFixture';

let api: Awaited<ReturnType<typeof startApi>>;
beforeEach(async () => {
  api = await startApi();
  await api.send('PATCH', '/api/integrations/github', { isEnabled: true });
  const linear = { isEnabled: true, config: { apiKey: 'lin_1' } };
  await api.send('PATCH', '/api/integrations/linear', linear);
});
afterEach(async () => {
  await api.close();
});

const NEW = { template: 'implement-feature', inputs: { ticket: ['LIN-482'], repo: ['acme/web'] } };

const start = async (job: unknown, path = '/api/jobs') => {
  const response = await api.post(path, job);
  return [response.status, await response.json()] as const;
};
const ask = async (path: string) => {
  const response = await api.ask(path);
  return [response.status, (await response.json()) as Problem] as const;
};

it('starts a job from a ticket and a repository', async () => {
  expect(await start(NEW)).toEqual([201, { id: '1' }]);
  const { summary, inputs } = await api.get<JobDetail>('/api/jobs/1');
  expect(summary).toMatchObject({
    name: 'CSV export',
    source: { type: 'linear.ticket', ref: 'LIN-482' },
    repository: 'acme/web',
  });
  expect(inputs.map(({ title }) => title)).toEqual(['CSV export', 'acme/web']);
});

it('starts nothing with an input that is missing or can’t be used, and names it', async () => {
  const inputs = { repo: ['acme/nope'], docs: ['page-1'] };
  expect(await start({ ...NEW, inputs })).toEqual([
    400,
    {
      error: 'Check what the job is given',
      fields: {
        ticket: 'Fill this in',
        docs: 'Notion is switched off',
        repo: 'GitHub has no repository "acme/nope"',
      },
    },
  ]);
  expect((await ask('/api/jobs/1'))[0]).toBe(404);
});

it('starts a job as the owner chose, and stops it after its spec', async () => {
  const kept = { baseBranch: 'next', notes: 'Be quick', draftPr: true };
  expect(await start({ ...NEW, ...kept, maxRounds: 5, approveSpec: true })).toEqual([
    201,
    { id: '1' },
  ]);
  await vi.waitFor(async () => {
    const { summary, item } = await api.get<JobDetail>('/api/jobs/1');
    expect(summary).toMatchObject({ status: 'waiting', currentStep: 'spec', maxRounds: 5 });
    expect(item?.ask).toMatchObject({ kind: 'plan', prompt: 'Approve the spec?' });
  });
  const [started] = api.log.eventsOf('1');
  expect(started).toMatchObject({ options: { ...kept, approve: ['spec'] } });
});

it('names each choice that it can’t take', async () => {
  const wrong = { baseBranch: 'a b', maxRounds: 0, inputs: { ticket: [''], repo: ['acme/web'] } };
  const [status, { fields }] = (await start({ ...NEW, ...wrong })) as [number, Problem];
  expect(status).toBe(400);
  expect(fields).toEqual({
    baseBranch: 'That is no name for a branch',
    maxRounds: 'Expected 1 to 10',
    ticket: expect.stringContaining('Too small') as string,
  });
  expect(await start({ ...NEW, baseBranch: 'gone' })).toEqual([
    400,
    {
      error: 'Check what the job is given',
      fields: { baseBranch: 'acme/web has no branch "gone"' },
    },
  ]);
  expect(await start({ ...NEW, baseBranch: 'down' })).toEqual([409, { error: 'git: down' }]);
  expect((await ask('/api/jobs/1'))[0]).toBe(404);
});

it('tells how many jobs a new one would wait behind', async () => {
  expect(await api.get('/api/queue')).toEqual({ ahead: 0 });
});

it('starts a job from a folder', async () => {
  const { folder, repository } = makeRepository();
  const job = { template: NEW.template, repository, name: 'CSV export', task: 'Export it' };
  expect(await start(job, '/api/jobs/local')).toEqual([201, { id: '1' }]);
  expect((await start({ ...job, name: '' }, '/api/jobs/local'))[0]).toBe(400);
  rmSync(folder, { recursive: true });
});

describe('what a job can be given', () => {
  it('is found by its reference', async () => {
    expect(await ask('/api/inputs/resolve?type=linear.ticket&ref=LIN-482')).toEqual([
      200,
      { ref: 'LIN-482', title: 'CSV export', url: 'https://linear.app/acme/issue/LIN-482' },
    ]);
  });

  it('is found by its name', async () => {
    const found = await api.get<readonly unknown[]>('/api/inputs/search?type=linear.ticket&q=csv');
    expect(found).toEqual([expect.objectContaining({ ref: 'LIN-482', title: 'CSV export' })]);
  });

  it.each([
    ['resolve?type=linear.ticket&ref=LIN-1', 404, 'Linear has no ticket "LIN-1"'],
    ['resolve?type=notion.page&ref=page-1', 409, 'Notion is switched off'],
    ['search?type=notion.page&q=data', 409, 'Notion is switched off'],
    ['search?type=linear.cycle&q=data', 404, 'Linear has no input "linear.cycle"'],
    ['search?type=slack.channel&q=data', 404, 'There is no integration "slack"'],
    ['resolve?type=linear.ticket', 400, 'Expected `ref`'],
    ['search?q=data', 400, 'Expected `type`'],
  ])('says what is wrong with %s', async (path, status, error) => {
    expect(await ask(`/api/inputs/${path}`)).toEqual([status, { error }]);
  });
});
