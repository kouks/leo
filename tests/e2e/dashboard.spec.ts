import { expect } from '@playwright/test';

import { expectAccessible, test } from './leoTest';

test.describe('with jobs', () => {
  test.use({ leoArgs: ['--fake'] });

  test('jobs move by themselves, and one starts to wait', async ({ ownersPage: page }) => {
    const needsYou = page.getByRole('region', { name: 'Needs you' });
    const asks = needsYou.getByRole('link');
    await expect(asks).toHaveCount(1);
    await expect(asks).toContainText('Approve this change?');
    await expect(asks).toContainText('Dark mode settings · Your review');
    await expect(page.getByRole('link', { name: 'Dashboard 1 waiting for you' })).toBeVisible();
    await expect(page.getByRole('link', { name: /Search bug ?, Review, Working$/ })).toBeVisible();
    await expect(page.getByText('Email digest')).toBeHidden();
    await expectAccessible(page);

    // Nobody reloads the page from here on.
    await expect(page.getByRole('link', { name: /Search bug ?, Evaluate, Working$/ })).toBeVisible({
      timeout: 10_000,
    });
    await expect(asks).toHaveCount(2, { timeout: 10_000 });
    await expect(asks.last()).toContainText('CSV export · Spec');
    await expect(page.getByRole('link', { name: 'Dashboard 2 waiting for you' })).toBeVisible();
  });

  test('the keyboard reaches and opens a job', async ({ ownersPage: page }) => {
    await expect(page.getByRole('link', { name: /Approve this change/ })).toBeVisible();
    // The menu's two links come first, then what waits.
    for (let count = 0; count < 3; count += 1) await page.keyboard.press('Tab');
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/\/jobs\/6$/);
  });
});

test('an empty Leo says that nothing waits, and shows the steps', async ({ ownersPage: page }) => {
  await expect(page.getByText('Nothing is waiting on you.')).toBeVisible();
  await expect(page.getByRole('columnheader', { name: 'Implement a feature' })).toBeVisible();
  await expect(page.getByRole('columnheader', { name: 'Watch CI' })).toBeAttached();
  await expectAccessible(page);
});
