import { expect, it, vi } from 'vitest';
import { z } from 'zod';

import { reviewContext, runAgent, result } from './agentFixture';
import type { LeoTool } from './leoTool';
import { callTools } from './toolSessionFixture';

const run = vi.fn<LeoTool['run']>(() => Promise.resolve('Nothing'));
const toolAt = (server: string, id: string): LeoTool => ({
  server,
  id,
  description: `Does ${id}`,
  inputSchema: z.strictObject({ query: z.string() }),
  run,
});
const toolsOf = () => [
  toolAt('linear', 'search'),
  toolAt('linear', 'read'),
  toolAt('wiki', 'find'),
];
const SEARCH = { server: 'linear', tool: 'search', input: { query: 'csv' } };

it('runs in Leo what the agent calls, and answers the agent', async () => {
  run.mockImplementationOnce(async (_input, report) => {
    await report({ type: 'output', text: 'Linear: Search', code: 'csv' });
    return 'LIN-482 CSV export';
  });
  const calls = [{ server: 'linear' }, SEARCH, { server: 'wiki' }];
  const { reports, seen } = await callTools({ toolsOf, calls });
  expect(run.mock.lastCall?.[0]).toEqual({ query: 'csv' });
  expect(reports).toEqual([{ type: 'output', text: 'Linear: Search', code: 'csv' }]);
  const [linear, found, wiki] = seen.results;
  expect(linear?.tools).toMatchObject([
    { name: 'search', description: 'Does search', inputSchema: { required: ['query'] } },
    { name: 'read' },
  ]);
  expect(wiki?.tools?.map(({ name }) => name)).toEqual(['find']);
  expect(found).toMatchObject({ content: [{ text: 'LIN-482 CSV export' }], isError: false });
});

it('tells the agent what went wrong, and cuts what is too long for it', async () => {
  run.mockRejectedValueOnce(new Error('Linear is switched off'));
  run.mockResolvedValueOnce('x'.repeat(60_000));
  const { seen } = await callTools({ toolsOf, calls: [SEARCH, SEARCH] });
  const [failed, long] = seen.results;
  expect(failed).toMatchObject({ content: [{ text: 'Linear is switched off' }], isError: true });
  expect(long?.content?.[0]?.text).toHaveLength(50_000);
  expect(long?.content?.[0]?.text).toMatch(/x\n\n\(Cut here: it is too long\.\)$/);
});

it('lets the agent use the servers of its step without asking, and no others', async () => {
  const context = await reviewContext();
  const { definition } = context.step;
  if (definition.type !== 'agent') throw new Error('Review is an agent');
  const docs = { type: 'http', url: 'https://docs.example/mcp' };
  const access = { ...definition.access, mcpServers: { docs } };
  const step = { ...context.step, definition: { ...definition, access } };
  const done = result({ structured_output: { outcome: 'ok', summary: '' } });
  const { options } = await runAgent({ ...context, step }, [done]);
  expect(options).toMatchObject({ mcpServers: { docs }, strictMcpConfig: true });
  const asked = { signal: new AbortController().signal, toolUseID: '1', requestId: '1' };
  const input = { query: 'csv' };
  const answer = await options.canUseTool?.('mcp__docs__find', input, asked);
  expect(answer).toEqual({ behavior: 'allow', updatedInput: input });
});
