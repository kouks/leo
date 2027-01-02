import type { IntegrationAccess } from '@leo/core/step';
import { callTools, type ToolCall } from '@leo/runner/toolSessionFixture';
import { expect, it } from 'vitest';

import { FAKE_INTEGRATIONS } from '../fake/fakeIntegrations';
import { openLeo } from '../leo';
import { integrationTools } from './integrationTools';

const LIST = { server: 'linear' };
const COMMENT = {
  server: 'linear',
  tool: 'comment',
  input: { ticket: 'LIN-482', body: 'All done' },
};
const SEARCH = { server: 'linear', tool: 'search', input: { query: 'csv' } };

/** Lets an agent of a step that may reach Linear make its calls. */
const call = async (linear: IntegrationAccess, ...calls: readonly ToolCall[]) => {
  const { integrations } = openLeo(':memory:', { integrations: FAKE_INTEGRATIONS });
  await integrations.change('linear', { isEnabled: true, config: { apiKey: 'lin_secret' } });
  // Notion is off, whatever the step says.
  const access = { integrations: { linear, notion: 'read' } } as const;
  return callTools({ access, toolsOf: integrationTools(integrations), calls });
};

it('lets an agent read, and tells the owner what it looked for', async () => {
  const { reports, seen } = await call('read', LIST, SEARCH);
  expect(seen.results[0]?.tools?.map(({ name }) => name)).toEqual(['search']);
  expect(seen.results[1]).toMatchObject({ content: [{ text: 'LIN-482 CSV export' }] });
  expect(reports).toEqual([{ type: 'output', text: 'Linear: Search', code: 'csv' }]);
});

it('lets one with more rights ask for a write, which Leo does', async () => {
  const { reports, seen } = await call('read-write', LIST, COMMENT);
  expect(seen.results[0]?.tools?.map(({ name }) => name)).toEqual(['search', 'comment']);
  expect(seen.results[1]).toMatchObject({ content: [{ text: 'ok' }], isError: false });
  const { input: parameters } = COMMENT;
  expect(reports).toEqual([{ type: 'writing', service: 'Linear', action: 'Comment', parameters }]);
});

it('tells both of a write that failed', async () => {
  const run = () => Promise.reject(new Error('503 for lin_secret'));
  const broken = FAKE_INTEGRATIONS.map((each) => ({
    ...each,
    actions: each.actions.map((action) => ({ ...action, run })),
  }));
  const { integrations } = openLeo(':memory:', { integrations: broken });
  await integrations.change('linear', { isEnabled: true, config: { apiKey: 'lin_secret' } });
  const access = { integrations: { linear: 'read-write' } } as const;
  const toolsOf = integrationTools(integrations);
  const { reports, seen } = await callTools({ access, toolsOf, calls: [COMMENT] });
  expect(seen.results).toMatchObject([{ content: [{ text: '503 for •••' }], isError: true }]);
  expect(reports).toMatchObject([
    { type: 'writing', action: 'Comment' },
    { type: 'output', text: 'Not done: 503 for •••' },
  ]);
});

it('keeps the key from the agent', async () => {
  const { seen } = await call('read-write', LIST, SEARCH);
  expect(seen.argv.join(' ')).toContain('--allowedTools');
  expect(seen.env).toHaveProperty('CLAUDE_CODE_OAUTH_TOKEN', 'claude-token');
  expect(JSON.stringify(seen)).not.toContain('lin_secret');
});

it('gives no tools of what the step has off, or the owner', async () => {
  const { integrations } = openLeo(':memory:', { integrations: FAKE_INTEGRATIONS });
  const tools = (linear: IntegrationAccess) =>
    callTools({
      access: { integrations: { linear } },
      toolsOf: (context) => {
        const given = integrationTools(integrations)(context);
        expect(given).toEqual([]);
        return given;
      },
      calls: [],
    });
  await tools('read-write');
  await integrations.change('linear', { isEnabled: true, config: { apiKey: 'lin_secret' } });
  await tools('off');
});
