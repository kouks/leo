import { expect, it } from 'vitest';

import { CONTEXT, standInLinear, TICKET, WITH_TEAM } from './linearFixture';
import { ticket } from './ticket';

const FOUND = { ref: 'LIN-482', title: TICKET.title, url: TICKET.url };
const ONE = { issues: { nodes: [TICKET] } };
const NONE = { issues: { nodes: [] } };

it.each([' LIN-482 ', 'lin-482', TICKET.url, 'https://linear.app/acme/issue/LIN-482'])(
  'is found by "%s"',
  async (ref) => {
    const calls = standInLinear(ONE);
    expect(await ticket.resolve(ref, CONTEXT)).toEqual(FOUND);
    expect(calls[0]).toMatchObject({
      url: 'https://api.linear.app/graphql',
      key: 'lin_api_1',
      variables: { team: expect.stringMatching(/^lin$/i) as unknown, number: 482 },
    });
  },
);

it('needs no team when there is a default one', async () => {
  const calls = standInLinear(ONE);
  expect(await ticket.resolve('482', WITH_TEAM)).toEqual(FOUND);
  expect(calls[0]?.variables).toEqual({ team: 'lin', number: 482 });
});

it('is not found when there is none, and Linear is not asked about what is no ID', async () => {
  const calls = standInLinear(NONE);
  expect(await ticket.resolve('LIN-9999', CONTEXT)).toBeNull();
  for (const ref of ['482', 'the export', 'LIN-', 'https://example.com/issue/LIN-482']) {
    expect(await ticket.resolve(ref, CONTEXT)).toBeNull();
  }
  expect(calls).toHaveLength(1);
});

it('is searched by the words of its title, in the default team', async () => {
  const calls = standInLinear(ONE, ONE);
  expect(await ticket.search('csv  export', WITH_TEAM)).toEqual([FOUND]);
  await ticket.search('', CONTEXT);
  const words = ['csv', 'export'].map((word) => ({ title: { containsIgnoreCaseAndAccent: word } }));
  expect(calls.map(({ variables }) => variables)).toEqual([
    { filter: { team: { key: { eqIgnoreCase: 'lin' } }, and: words } },
    { filter: {} },
  ]);
});

it('is copied with its facts, its text and its comments, the oldest first', async () => {
  standInLinear(ONE);
  expect(await ticket.snapshot?.(FOUND, CONTEXT)).toBe(
    `- Status: In Progress
- Priority: High
- Labels: export, web
- Assignee: Ada Lovelace
- Project: Exports

People want **CSV**.

- All columns

## Comments

### Ada Lovelace, 2026-12-29

Which separator?

### Grace, 2026-12-30

Semicolons, please.`,
  );
});

it('is copied without what it does not have, and says so when it has more', async () => {
  const bare = { description: null, labels: { nodes: [] }, assignee: null, project: null };
  const comments = { nodes: [], pageInfo: { hasNextPage: false } };
  standInLinear({ issues: { nodes: [{ ...TICKET, ...bare, comments }] } });
  expect(await ticket.snapshot?.(FOUND, CONTEXT)).toBe('- Status: In Progress\n- Priority: High');

  const many = { ...TICKET.comments, pageInfo: { hasNextPage: true } };
  standInLinear({ issues: { nodes: [{ ...TICKET, comments: many }] } });
  expect(await ticket.snapshot?.(FOUND, CONTEXT)).toContain('Older comments are left out.');
});
