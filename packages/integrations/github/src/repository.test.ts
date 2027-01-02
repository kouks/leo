import { expect, it } from 'vitest';

import { CONTEXT, standInGh } from './ghFixture';
import { repository } from './repository';

const WEB = { nameWithOwner: 'acme/web', url: 'https://github.com/acme/web' };
const FOUND = { ref: 'acme/web', title: 'acme/web', url: WEB.url };
const GONE = {
  code: 1,
  err: "GraphQL: Could not resolve to a Repository with the name 'acme/gone'. (repository)\n",
};
const ACME = { ...CONTEXT, config: { owner: 'acme' } };

it('is found by its name or address, as GitHub writes it', async () => {
  const calls = standInGh({ 'repo view': { out: WEB } });
  expect(await repository.resolve('https://github.com/Acme/Web', CONTEXT)).toEqual(FOUND);
  expect(await repository.resolve('web', ACME)).toEqual(FOUND);
  const args = (name: string) => ['repo', 'view', name, '--json', 'nameWithOwner,url'];
  expect(calls().map((call) => call.args)).toEqual([args('Acme/Web'), args('acme/web')]);
});

it('is not found when there is none, and GitHub is not asked about what is no name', async () => {
  const calls = standInGh({ 'repo view acme/gone': GONE });
  expect(await repository.resolve('acme/gone', CONTEXT)).toBeNull();
  expect(await repository.resolve('--web', CONTEXT)).toBeNull();
  expect(calls()).toHaveLength(1);
});

it('says so when GitHub cannot be asked', async () => {
  standInGh({ 'repo view': { code: 1, err: 'error connecting to api.github.com\n' } });
  await expect(repository.resolve('acme/web', CONTEXT)).rejects.toThrow(
    /^error connecting to api.github.com$/,
  );
});

it('is searched among those of the owner, or of the default organization', async () => {
  const other = { nameWithOwner: 'acme/api', url: 'https://github.com/acme/api' };
  const calls = standInGh({ 'repo list': { out: [other, WEB] } });
  expect(await repository.search(' WEB ', CONTEXT)).toEqual([FOUND]);
  expect(await repository.search('', ACME)).toHaveLength(2);
  const rest = ['--no-archived', '--limit', '200', '--json', 'nameWithOwner,url'];
  expect(calls().map(({ args }) => args)).toEqual([
    ['repo', 'list', ...rest],
    ['repo', 'list', 'acme', ...rest],
  ]);
});

it('is copied as a few facts', async () => {
  const facts = {
    description: 'The shop.',
    visibility: 'PRIVATE',
    defaultBranchRef: { name: 'trunk' },
    primaryLanguage: { name: 'TypeScript' },
  };
  standInGh({ 'repo view': { out: facts } });
  expect(await repository.snapshot?.(FOUND, CONTEXT)).toBe(
    'Private repository, mostly TypeScript. Its default branch is `trunk`.\n\nThe shop.',
  );
  standInGh({ 'repo view': { out: { ...facts, description: '', primaryLanguage: null } } });
  expect(await repository.snapshot?.(FOUND, CONTEXT)).toBe(
    'Private repository. Its default branch is `trunk`.\n\n',
  );
});

it("gives Leo's git its address, and the token beside it", async () => {
  standInGh({ 'repo view acme/gone': GONE, 'repo view': { out: WEB } });
  const source = { url: WEB.url, credentialHelper: '!gh auth git-credential' };
  expect(await repository.gitSource?.('acme/web', CONTEXT)).toEqual(source);
  const withToken = { ...CONTEXT, config: { token: 'ghp_1' } };
  expect(await repository.gitSource?.('acme/web', withToken)).toEqual({
    ...source,
    env: { GH_TOKEN: 'ghp_1' },
  });
  await expect(repository.gitSource?.('acme/gone', CONTEXT)).rejects.toThrow('acme/gone');
});
