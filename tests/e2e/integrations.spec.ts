import { expect, type Page } from '@playwright/test';

import { expectAccessible, test } from './leoTest';
import { servicesEnv } from './realJob';

test.use({ leoEnv: servicesEnv });

/** The row of an integration, and what can be done there. */
const rowOf = (page: Page, name: string) => {
  const row = page.getByRole('region', { name });
  const toggle = page.getByRole('switch', { name });
  return {
    row,
    toggle,
    /** What the owner presses. The checkbox itself lies hidden under it. */
    track: row.locator('label').filter({ has: toggle }),
    configure: row.getByRole('button', { name: 'Configure' }),
    save: row.getByRole('button', { name: 'Save' }),
  };
};

test('the owner sets Linear up, and switches it on and off', async ({ leo, ownersPage: page }) => {
  await page.getByRole('link', { name: 'Integrations' }).click();
  const { row, toggle, track, configure, save } = rowOf(page, 'Linear');
  await expect(row.getByRole('list', { name: 'Inputs' }).getByRole('listitem')).toHaveText([
    'Ticket',
    'Project',
  ]);
  await track.click();
  await expect(row.getByRole('alert').first()).toHaveText('Linear is not set up yet');
  await expect(toggle).not.toBeChecked();
  await expectAccessible(page);

  await rowOf(page, 'Notion').configure.click();
  await configure.click();
  await expect(rowOf(page, 'Notion').save).not.toBeInViewport();
  await save.click();
  const key = row.getByLabel('API key');
  await expect(key).toBeFocused();
  await expect(row.getByText('Fill this in')).toBeVisible();
  await expectAccessible(page);
  await key.fill('lin_api_wrong');
  await save.click();
  await expect(row.getByText('Linear does not accept the API key')).toBeVisible();
  await key.fill('lin_api_right');
  await save.click();
  await expect(save).not.toBeInViewport();
  await expect(configure).toBeFocused();
  await track.click();
  await expect(toggle).toBeChecked();

  // Another page of the owner's hears of it, and nothing there has the key.
  const other = await page.context().newPage();
  await other.goto(new URL('/integrations', leo.link).href);
  const there = rowOf(other, 'Linear');
  await expect(there.toggle).toBeChecked();
  await there.configure.click();
  await expect(there.row.getByLabel('API key')).toHaveAttribute('placeholder', 'Stored');
  await expect(there.row.getByLabel('API key')).toHaveValue('');
  await track.click();
  await expect(there.toggle).not.toBeChecked();
  await other.close();
});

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
