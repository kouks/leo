import { createEngine } from '@leo/core/engine';
import type { StepEvent } from '@leo/core/executor';
import { fakeExecutors } from '@leo/core/fakeExecutors';
import type { Job } from '@leo/core/job';
import { jobState } from '@leo/core/jobState';
import type { ActionStep } from '@leo/core/step';
import type { Template } from '@leo/core/template';
import { secret } from '@leo/integrations-sdk/configFields';
import { defineAction, defineIntegration } from '@leo/integrations-sdk/defineIntegration';
import { beforeEach, expect, it, vi } from 'vitest';
import { z } from 'zod';

import { openLeo } from '../leo';
import { createActionExecutor } from './actionExecutor';

const run = vi.fn<() => Promise<'ok' | 'failed'>>();
const wiki = defineIntegration({
  id: 'wiki',
  name: 'Wiki',
  configSchema: z.strictObject({ token: secret('Token') }),
  inputs: [],
  tools: [],
  actions: [
    defineAction({
      id: 'comment',
      name: 'Comment',
      description: 'Comments on a page.',
      inputSchema: z.strictObject({ page: z.string(), body: z.string() }),
      outcomes: ['ok', 'failed'],
      run,
    }),
  ],
});

const TEMPLATE: Template = {
  name: 'tell',
  title: 'Tell',
  inputs: { page: { type: 'wiki.page', required: true }, docs: { type: 'wiki.page', many: true } },
  limits: { max_rounds: 2, step_timeout_min: 1 },
  steps: {
    build: { use: { id: 'build', tag: 'latest' }, next: { ok: 'tell' } },
    tell: { use: { id: 'tell', tag: 'latest' }, next: { ok: 'done', failed: 'build' } },
  },
};
const INPUTS: Job['inputs'] = {
  page: [{ ref: 'P-1', title: 'CSV export', url: 'https://wiki.example/P-1' }],
  docs: [{ ref: 'P-2', title: 'Rules' }],
};
const PARAMETERS = {
  page: '{{ inputs.page.ref }}',
  body: '{{ job.name }} is on {{ job.branch }}: {{ steps.build.note }}. See {{ inputs.docs.0.title }}.',
};

const ended: StepEvent = { type: 'ended', outcome: 'ok', note: 'All green' };

/** Runs a job that builds, and then does what the step says. */
const runJob = async (changes: Partial<ActionStep> = {}, isEnabled = true) => {
  const leo = openLeo(':memory:', { integrations: [wiki] });
  await leo.integrations.change('wiki', { isEnabled, config: { token: 'tok_1' } });
  const outcomes = ['ok', 'failed'];
  const tell = { id: 'tell', name: 'Tell', type: 'action', outcomes, integration: 'wiki' } as const;
  leo.steps.saveStep({ ...tell, action: 'comment', parameters: PARAMETERS, ...changes });
  const agent = {
    async *run() {
      yield await Promise.resolve(ended);
    },
  };
  const executors = { ...fakeExecutors(), agent, action: createActionExecutor(leo.integrations) };
  const engine = createEngine({ ...leo, executors });
  const id = engine.startJob(TEMPLATE, INPUTS);
  await engine.idle();
  const events = leo.log.eventsOf(id);
  return { events, job: jobState(events) };
};

beforeEach(() => {
  run.mockReset().mockResolvedValue('ok');
});

it('writes what the step says about the job, and ends with the outcome', async () => {
  const { events, job } = await runJob();
  const parameters = {
    page: 'P-1',
    body: 'CSV export is on leo/1-csv-export: All green. See Rules.',
  };
  expect(run).toHaveBeenCalledExactlyOnceWith(parameters, expect.anything());
  const writing = { type: 'writing', service: 'Wiki', action: 'Comment', parameters };
  expect(events.filter(({ type }) => type === 'step_event')).toMatchObject([{ event: writing }]);
  expect(job.status).toBe('done');
});

it('takes the job where the outcome leads', async () => {
  run.mockResolvedValueOnce('failed');
  const { job } = await runJob();
  expect(job).toMatchObject({ status: 'done', rounds: { build: 2, tell: 2 } });
});

it.each([
  ['the integration is off', {}, false, 'Wiki is switched off'],
  ['there is no such integration', { integration: 'slack' }, true, 'no integration "slack"'],
  ['there is no such action', { action: 'delete' }, true, 'Wiki has no action "delete"'],
  ['the action can end in another way', { outcomes: ['ok'] }, true, 'can end with "failed"'],
  [
    'a reference leads nowhere',
    { parameters: { page: '{{ inputs.page.ref }}', body: '{{ job.commit }}' } },
    true,
    'There is no value for {{ job.commit }}',
  ],
])('fails the job before it writes when %s', async (...given) => {
  const [, changes, isEnabled, reason] = given;
  const { job } = await runJob(changes, isEnabled);
  expect(job.status).toBe('failed');
  expect(job.reason).toContain(reason);
  expect(run).not.toHaveBeenCalled();
});

it('fails the job when the service does, without the key', async () => {
  run.mockRejectedValue(new Error('503 for tok_1'));
  expect((await runJob()).job).toMatchObject({ status: 'failed', reason: '503 for •••' });
});
