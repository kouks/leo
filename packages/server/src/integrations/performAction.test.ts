import type { StepReport } from '@leo/core/executor';
import { secret } from '@leo/integrations-sdk/configFields';
import { defineAction, defineIntegration } from '@leo/integrations-sdk/defineIntegration';
import { beforeEach, expect, it, vi } from 'vitest';
import { z } from 'zod';

import { openLeo } from '../leo';
import { performAction } from './performAction';

const order: unknown[] = [];
const run = vi.fn(() => {
  order.push('written');
  return Promise.resolve('ok' as const);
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

const perform = async (changes: object = {}, isEnabled = true) => {
  const { integrations } = openLeo(':memory:', { integrations: [wiki] });
  await integrations.change('wiki', { isEnabled, config: { token: 'tok_1' } });
  const wanted = { integration: 'wiki', action: 'comment', parameters: PARAMETERS };
  return performAction(integrations, { ...wanted, signal, report, ...changes });
};

beforeEach(() => {
  order.length = 0;
  vi.clearAllMocks();
});

it('tells the owner what it writes before it does, and returns the outcome', async () => {
  expect(await perform()).toBe('ok');
  const said = { type: 'writing', service: 'Wiki', action: 'Comment', parameters: PARAMETERS };
  expect(order).toEqual([said, 'written']);
  expect(run).toHaveBeenCalledWith(PARAMETERS, { config: { token: 'tok_1' }, signal });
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
