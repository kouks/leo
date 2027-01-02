import { describe, expect, it, vi } from 'vitest';
import { z } from 'zod';

import { secret } from './configFields';
import { defineAction, defineIntegration, defineTool } from './defineIntegration';

const CONTEXT = {
  config: {},
  signal: new AbortController().signal,
  key: 'key',
  say: () => Promise.resolve(),
};

it('names the inputs after their integration', () => {
  const { inputs } = defineIntegration({
    id: 'linear',
    name: 'Linear',
    configSchema: z.strictObject({ apiKey: secret('API key') }),
    inputs: [{ id: 'ticket', name: 'Ticket', resolve: vi.fn(), search: vi.fn() }],
    tools: [],
    actions: [],
  });
  expect(inputs.map(({ id }) => id)).toEqual(['linear.ticket']);
});

const run = vi.fn(({ count }: { readonly count: number }) =>
  Promise.resolve(count > 1 ? ('many' as const) : ('one' as const)),
);
const ABOUT = {
  id: 'count',
  name: 'Count',
  description: 'Counts.',
  inputSchema: z.strictObject({ count: z.coerce.number() }),
  run,
};

describe.each([
  ['tool', defineTool(ABOUT)],
  ['action', defineAction({ ...ABOUT, outcomes: ['one', 'many'] })],
])('a %s', (_kind, made) => {
  it('gets its input as its schema reads it', async () => {
    expect(await made.run({ count: '2' }, CONTEXT)).toBe('many');
    expect(run).toHaveBeenCalledWith({ count: 2 }, CONTEXT);
  });

  it('does not run with an input that does not fit', async () => {
    run.mockClear();
    await expect(made.run({ count: 1, more: true }, CONTEXT)).rejects.toThrow('more');
    expect(run).not.toHaveBeenCalled();
  });
});
