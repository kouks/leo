import { afterEach, expect, it, vi } from 'vitest';

import { stubLeo } from './leoServerFixture';
import { NEW_JOB_ACTIONS } from './newJobActions';

afterEach(() => {
  vi.unstubAllGlobals();
});

it('asks for what an address stands for, and for what fits some words', async () => {
  const address = 'https://linear.app/acme/issue/LIN-482?a=b&c';
  const leo = stubLeo({});
  await NEW_JOB_ACTIONS.find('linear.ticket', address);
  await NEW_JOB_ACTIONS.search('notion.page', 'house & style');
  const asked = leo.asked.map((path) => new URL(path, 'http://leo'));
  expect(asked.map(({ pathname, searchParams }) => [pathname, ...searchParams.values()])).toEqual([
    ['/api/inputs/resolve', 'linear.ticket', address],
    ['/api/inputs/search', 'notion.page', 'house & style'],
  ]);
});

it('has Leo’s own words for what it refuses', async () => {
  const problem = { error: 'Linear has no ticket "LIN-1"' };
  vi.stubGlobal('fetch', () => Promise.resolve(Response.json(problem, { status: 404 })));
  expect(await NEW_JOB_ACTIONS.find('linear.ticket', 'LIN-1')).toEqual({ value: null, problem });
});

it('knows how many jobs are ahead, if Leo says so', async () => {
  stubLeo({ '/api/queue': { ahead: 2 } });
  expect(await NEW_JOB_ACTIONS.ahead()).toBe(2);
  stubLeo({});
  expect(await NEW_JOB_ACTIONS.ahead()).toBeNull();
});
