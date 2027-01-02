import type { FoundInput, Integration, IntegrationContext } from '@leo/core/integration';
import type { TemplateInput } from '@leo/core/template';
import { secret } from '@leo/integrations-sdk/configFields';
import { defineIntegration } from '@leo/integrations-sdk/defineIntegration';
import { beforeEach, expect, it, vi } from 'vitest';
import { z } from 'zod';

import { openLeo } from '../leo';
import { locateWith, searchInputs, takeInputs } from './jobInputs';

const resolve = vi.fn<(ref: string, context: IntegrationContext) => Promise<FoundInput | null>>();
const snapshot = vi.fn<(input: FoundInput) => Promise<string>>();
const search = vi.fn<() => Promise<readonly FoundInput[]>>();

const wiki: Integration = defineIntegration({
  id: 'wiki',
  name: 'Wiki',
  configSchema: z.strictObject({ token: secret('Token') }),
  inputs: [
    { id: 'page', name: 'Page', resolve, search, snapshot },
    { id: 'space', name: 'Space', resolve, search },
  ],
  tools: [],
  actions: [],
});

const openWiki = async () => {
  const { integrations } = openLeo(':memory:', { integrations: [wiki] });
  await integrations.change('wiki', { isEnabled: true, config: { token: 'tok_1' } });
  return integrations;
};
type Given = Readonly<Record<string, readonly string[]>>;
const take = async (inputs: Readonly<Record<string, TemplateInput>>, given: Given) =>
  takeInputs(await openWiki(), { inputs }, given);

const PAGE = { type: 'wiki.page' };

beforeEach(() => {
  vi.resetAllMocks();
  resolve.mockImplementation((ref) => Promise.resolve({ ref, title: `On ${ref}` }));
  snapshot.mockImplementation(({ ref }) => Promise.resolve(`\nAll of ${ref}.\n\n`));
});

it('copies each page, and says at its top where it is from', async () => {
  const found = { ref: 'P-1', title: 'One\n\nwith a break', url: 'https://wiki.example/P-1' };
  resolve.mockResolvedValueOnce(found);
  const { docs } = await take({ docs: { ...PAGE, many: true } }, { docs: ['https://p1', 'P-2'] });
  expect(docs).toEqual([
    {
      ...found,
      markdown:
        '# One with a break\n\n> Copied from Wiki, page P-1, https://wiki.example/P-1\n\nAll of P-1.\n',
    },
    {
      ref: 'P-2',
      title: 'On P-2',
      markdown: '# On P-2\n\n> Copied from Wiki, page P-2\n\nAll of P-2.\n',
    },
  ]);
  expect(resolve.mock.lastCall?.[1].config).toEqual({ token: 'tok_1' });
});

it('makes no copy of what has nothing to read', async () => {
  const { space } = await take({ space: { type: 'wiki.space' } }, { space: ['S'] });
  expect(space).toEqual([{ ref: 'S', title: 'On S' }]);
});

it('goes without what is not required', async () => {
  expect(await take({ docs: PAGE }, {})).toEqual({ docs: [] });
});

it('takes nothing unless all of it is right, and says what is wrong with each', async () => {
  resolve.mockResolvedValueOnce(null).mockRejectedValueOnce(new Error('503 for tok_1'));
  const inputs = { gone: PAGE, down: PAGE, one: PAGE, needed: { ...PAGE, required: true } };
  const given = { gone: ['P-9'], down: ['P-1'], one: ['P-1', 'P-2'], constructor: ['P-1'] };
  await expect(take(inputs, given)).rejects.toMatchObject({
    status: 400,
    fields: {
      gone: 'Wiki has no page "P-9"',
      down: '503 for •••',
      one: 'This takes only one',
      needed: 'Fill this in',
      constructor: 'The template has no such input',
    },
  });
});

it('finds no more than a list can show', async () => {
  const many = Array.from({ length: 30 }, (_, index) => ({ ref: `P-${index}`, title: 'Page' }));
  search.mockResolvedValue(many);
  expect(await searchInputs(await openWiki(), 'wiki.page', 'page')).toEqual(many.slice(0, 20));
});

it("finds a repository on this computer by its path, and others through GitHub's integration", async () => {
  const source = { url: 'https://github.com/acme/web', credentialHelper: '!true' };
  const gitSource = vi.fn(() => Promise.resolve(source));
  const github = defineIntegration({
    ...{ id: 'github', name: 'GitHub', configSchema: z.strictObject({}), tools: [], actions: [] },
    inputs: [{ id: 'repository', name: 'Repository', resolve, search, gitSource }],
  });
  const { integrations } = openLeo(':memory:', { integrations: [github] });
  const locate = locateWith(integrations);
  expect(await locate('/home/ada/web')).toBe('/home/ada/web');
  await expect(locate('acme/web')).rejects.toThrow('GitHub is');
  await integrations.change('github', { isEnabled: true });
  expect(await locate('acme/web')).toEqual(source);
  expect(gitSource).toHaveBeenCalledExactlyOnceWith('acme/web', expect.anything());
});
