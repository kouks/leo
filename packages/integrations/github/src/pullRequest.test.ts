import { expect, it } from 'vitest';

import { CONTEXT, standInGh } from './ghFixture';
import { pullRequest } from './pullRequest';

const URL = 'https://github.com/acme/web/pull/12';
const FOUND = { ref: 'acme/web#12', title: 'Add the cart', url: URL };
const ACME = { ...CONTEXT, config: { owner: 'acme' } };

it('is found by its address or number', async () => {
  const calls = standInGh({ 'pr view': { out: { title: FOUND.title, url: URL } } });
  expect(await pullRequest.resolve(`${URL}/files`, CONTEXT)).toEqual(FOUND);
  expect(await pullRequest.resolve('web#12', ACME)).toEqual(FOUND);
  const args = ['pr', 'view', '12', '--repo', 'acme/web', '--json', 'title,url'];
  expect(calls().map((call) => call.args)).toEqual([args, args]);
});

it('is not found when there is none', async () => {
  const err = 'GraphQL: Could not resolve to a PullRequest with the number of 12.';
  standInGh({ 'pr view': { code: 1, err } });
  expect(await pullRequest.resolve('acme/web#12', CONTEXT)).toBeNull();
  expect(await pullRequest.resolve('the cart', CONTEXT)).toBeNull();
});

it('needs its repository', async () => {
  await expect(pullRequest.resolve('#12', CONTEXT)).rejects.toThrow('as in acme/web#12');
});

it('is searched among the open ones', async () => {
  const one = { number: 12, repository: { nameWithOwner: 'acme/web', name: 'web' } };
  const calls = standInGh({ 'search prs': { out: [{ ...one, title: FOUND.title, url: URL }] } });
  expect(await pullRequest.search('--web cart', CONTEXT)).toEqual([FOUND]);
  await pullRequest.search('cart', ACME);
  const rest = ['--state', 'open', '--limit', '20', '--json', 'title,url,number,repository', '--'];
  expect(calls().map(({ args }) => args)).toEqual([
    ['search', 'prs', '--involves', '@me', ...rest, '--web cart'],
    ['search', 'prs', '--owner', 'acme', ...rest, 'cart'],
  ]);
});

it('is copied with what it says and the files it changes', async () => {
  const content = {
    state: 'OPEN',
    author: { login: 'ada' },
    baseRefName: 'main',
    headRefName: 'cart',
    body: 'A cart.\n',
    files: [{ path: 'src/cart.ts', additions: 12, deletions: 3 }],
  };
  standInGh({ 'pr view 12 --repo acme/web': { out: content } });
  expect(await pullRequest.snapshot?.(FOUND, CONTEXT)).toBe(
    [
      'Open, by ada, from `cart` into `main`.',
      'A cart.',
      '## Changed files',
      '- `src/cart.ts` (+12 −3)',
    ].join('\n\n'),
  );
});
