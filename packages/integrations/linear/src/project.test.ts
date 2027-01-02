import { expect, it } from 'vitest';

import { CONTEXT, standInLinear } from './linearFixture';
import { project } from './project';

const PROJECT = {
  slugId: '3f2a1b0c9d8e',
  name: 'Checkout',
  url: 'https://linear.app/acme/project/checkout-3f2a1b0c9d8e',
  description: 'A faster way to pay.',
  content: '## Why\n\nPeople leave.',
  status: { name: 'Planned' },
  issues: {
    pageInfo: { hasNextPage: false },
    nodes: [
      { identifier: 'LIN-2', title: 'Pay', sortOrder: 7.5, state: { name: 'Todo' } },
      { identifier: 'LIN-1', title: 'Cart', sortOrder: -3, state: { name: 'Done' } },
    ],
  },
};
const ONE = { projects: { nodes: [PROJECT] } };
const FOUND = { ref: PROJECT.slugId, title: 'Checkout', url: PROJECT.url };

it.each([
  [' Checkout ', 'Checkout'],
  [PROJECT.slugId, PROJECT.slugId],
  [PROJECT.url, PROJECT.slugId],
  [`${PROJECT.url}/overview`, PROJECT.slugId],
])('is found by "%s"', async (text, ref) => {
  const calls = standInLinear(ONE);
  expect(await project.resolve(text, CONTEXT)).toEqual(FOUND);
  expect(calls[0]?.variables).toEqual({ ref });
});

it('is not found when there is none', async () => {
  standInLinear({ projects: { nodes: [] } });
  expect(await project.resolve('Nope', CONTEXT)).toBeNull();
});

it('is searched by its name', async () => {
  const calls = standInLinear(ONE);
  expect(await project.search(' check ', CONTEXT)).toEqual([FOUND]);
  expect(calls[0]?.variables).toEqual({ words: 'check' });
});

it('is copied with its tickets in their order', async () => {
  const issues = { ...PROJECT.issues, pageInfo: { hasNextPage: true } };
  standInLinear({ projects: { nodes: [{ ...PROJECT, issues }] } });
  expect(await project.snapshot?.(FOUND, CONTEXT)).toBe(
    [
      '- Status: Planned',
      'A faster way to pay.',
      '## Why',
      'People leave.',
      '## Tickets',
      '- LIN-1 Cart (Done)\n- LIN-2 Pay (Todo)',
      'It has more tickets, which are left out.',
    ].join('\n\n'),
  );
});
