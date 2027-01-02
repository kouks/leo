import path from 'node:path';

import { expect } from '@playwright/test';

import { test } from './leoTest';

const BIN = path.join(import.meta.dirname, 'bin');

test.use({ leoEnv: { PATH: `${BIN}:${process.env['PATH'] ?? ''}` } });

test('GitHub finds repositories once it is on', async ({ leo, ownersPage: page }) => {
  const { origin } = new URL(leo.link);
  const change = (data: object) =>
    page.request.patch(`${origin}/api/integrations/github`, { headers: { origin }, data });
  const resolve = async (ref: string) => {
    const query = new URLSearchParams({ type: 'github.repository', ref });
    const response = await page.request.get(`${origin}/api/inputs/resolve?${query}`);
    return { status: response.status(), body: (await response.json()) as unknown };
  };

  expect(await resolve('acme/toy')).toMatchObject({ status: 409 });
  const refused = await change({ isEnabled: true, config: { token: 'ghp_wrong' } });
  expect(refused.ok()).toBe(false);
  expect(await refused.json()).toMatchObject({ error: 'gh: Bad credentials (HTTP 401)' });

  const config = { token: 'ghp_right', owner: 'acme' };
  expect((await change({ isEnabled: true, config })).ok()).toBe(true);
  const toy = { ref: 'acme/toy', title: 'acme/toy' };
  for (const ref of ['toy', 'https://github.com/Acme/toy']) {
    expect(await resolve(ref)).toMatchObject({ status: 200, body: toy });
  }
  expect(await resolve('gone')).toEqual({
    status: 404,
    body: { error: 'GitHub has no repository "gone"' },
  });
  const listed = await page.request.get(`${origin}/api/integrations`);
  expect(await listed.text()).not.toContain('ghp_');
});
