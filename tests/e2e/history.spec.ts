import { expect } from '@playwright/test';

import { expectAccessible, test } from './leoTest';

test.describe('with finished jobs', () => {
  test.use({ leoArgs: ['--fake'] });

  test('a job arrives as it finishes', async ({ ownersPage: page }) => {
    await page.getByRole('link', { name: 'History' }).click();
    const jobs = page.getByRole('rowheader');
    await expect(jobs).toHaveText([
      '4 Date filter',
      '3 Avatar upload',
      '2 Team invites',
      '1 Email digest',
    ]);
    await expectAccessible(page);

    // Nobody reloads the page from here on.
    await expect(jobs.first()).toHaveText('9 Search bug', { timeout: 30_000 });
    await expect(jobs).toHaveCount(5);
    await page.getByRole('link', { name: /^Dashboard/ }).click();
    await expect(page.getByRole('heading', { name: 'Needs you' })).toBeVisible();
    await expect(page.getByText('Search bug')).toBeHidden();
  });

  test('a job leads back to where it was opened', async ({ ownersPage: page }) => {
    await page.getByRole('link', { name: 'History' }).click();
    await page.getByRole('link', { name: /Team invites$/ }).click();
    const main = page.getByRole('main');
    await expect(main.locator('header').getByText('Failed', { exact: true })).toBeVisible();
    await expect(main).toContainText('Failed: The agent’s container ran out of memory');
    await page.reload();
    await main.getByRole('link', { name: 'History' }).click();
    await expect(page).toHaveURL(/\/history$/);
    await expect(page.getByRole('rowheader', { name: /Team invites/ })).toBeVisible();
  });
});

test('says so when nothing has finished', async ({ ownersPage: page }) => {
  await page.getByRole('link', { name: 'History' }).click();
  await expect(page.getByText('No finished jobs yet.')).toBeVisible();
  await expectAccessible(page);
});
