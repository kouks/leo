import type { StepReport } from '@leo/core/executor';
import { jobState } from '@leo/core/jobState';
import { enter, started as begun } from '@leo/core/jobStateFixture';
import { secret } from '@leo/integrations-sdk/configFields';
import {
  type ActionContext,
  defineAction,
  defineIntegration,
} from '@leo/integrations-sdk/defineIntegration';
import { beforeEach, expect, it, vi } from 'vitest';
import { z } from 'zod';

import { openLeo } from '../leo';
import { performAction } from './performAction';

const order: unknown[] = [];
const run = vi.fn(async (_parameters: unknown, { say }: ActionContext) => {
  order.push('written');
  await say('Half way');
  return 'ok' as const;
});
const report = vi.fn((said: StepReport) => {
  order.push(said);
  return Promise.resolve();
});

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
      outcomes: ['ok'],
      run,
    }),
  ],
});

const PARAMETERS = { page: 'P-1', body: 'Done' };
const { signal } = new AbortController();

/** The second round of a job's first step. */
const context = { job: jobState([begun(), enter('build')]), round: 2 };

const perform = async (changes: object = {}, isEnabled = true) => {
  const { integrations } = openLeo(':memory:', { integrations: [wiki] });
  await integrations.change('wiki', { isEnabled, config: { token: 'tok_1' } });
  const wanted = { integration: 'wiki', action: 'comment', parameters: PARAMETERS };
  return performAction(integrations, { ...wanted, context, signal, report, ...changes });
};

beforeEach(() => {
  order.length = 0;
  vi.clearAllMocks();
});

it('tells the owner what it writes before it does, and returns the outcome', async () => {
  expect(await perform()).toBe('ok');
  const said = { type: 'writing', service: 'Wiki', action: 'Comment', parameters: PARAMETERS };
  expect(order).toEqual([said, 'written', { type: 'output', text: 'Half way' }]);
  const given = { config: { token: 'tok_1' }, signal };
  expect(run).toHaveBeenCalledWith(PARAMETERS, expect.objectContaining(given));
});

it('has a key for each write, which is the same once it is asked for again', async () => {
  await perform();
  await perform();
  await perform({ parameters: { ...PARAMETERS, body: 'Not done' } });
  await perform({ context: { ...context, round: 3 } });
  // Of a Leo with another data folder, which counts from 1 as well.
  await perform({ context: { ...context, job: { ...context.job, commit: 'f00' } } });
  const [first, again, ...others] = run.mock.calls.map(([, { key }]) => key);
  expect(first).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-8[0-9a-f]{3}-[0-9a-f]{12}$/);
  expect(again).toBe(first);
  expect(new Set([first, ...others]).size).toBe(4);
});

it('writes nothing that the owner can’t see', async () => {
  const cut = () => Promise.reject(new Error('The job was stopped'));
  await expect(perform({ report: cut })).rejects.toThrow('The job was stopped');
  expect(run).not.toHaveBeenCalled();
});

it.each([
  ['an unknown integration', { integration: 'slack' }, 'There is no integration "slack"'],
  ['an unknown action', { action: 'delete' }, 'Wiki has no action "delete"'],
  ['parameters that don’t fit', { parameters: { page: 'P-1' } }, 'at body'],
])('does not write with %s', async (_name, changes, problem) => {
  await expect(perform(changes)).rejects.toThrow(problem);
  expect(order).toEqual([]);
});

it('does not write to what is off', async () => {
  await expect(perform({}, false)).rejects.toThrow('Wiki is switched off');
  expect(order).toEqual([]);
});
