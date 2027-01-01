import { expect } from '@playwright/test';

import { expectAccessible, test } from './leoTest';

test.describe('with jobs', () => {
  test.use({ leoArgs: ['--fake'] });

  test('jobs move by themselves, and one starts to wait', async ({ ownersPage: page }) => {
    const needsYou = page.getByRole('region', { name: 'Needs you' });
    const asks = needsYou.getByRole('link');
    await expect(asks).toHaveCount(2);
    await expect(asks.first()).toContainText('Approve this change?');
    await expect(asks.first()).toContainText('Dark mode settings · Your review');
    await expect(asks.last()).toContainText('Run this command?');
    await expect(page.getByRole('link', { name: 'Dashboard 2 waiting for you' })).toBeVisible();
    await expect(page.getByRole('link', { name: /Search bug ?, Review, Working$/ })).toBeVisible();
    await expect(page.getByText('Email digest')).toBeHidden();
    await expectAccessible(page);

    // Nobody reloads the page from here on.
    await expect(page.getByRole('link', { name: /Search bug ?, Evaluate, Working$/ })).toBeVisible({
      timeout: 10_000,
    });
    await expect(asks).toHaveCount(3, { timeout: 10_000 });
    await expect(asks.last()).toContainText('CSV export · Spec');
    await expect(page.getByRole('link', { name: 'Dashboard 3 waiting for you' })).toBeVisible();
  });

  test('the keyboard reaches and opens a job', async ({ ownersPage: page }) => {
    await expect(page.getByRole('link', { name: /Approve this change/ })).toBeVisible();
    // The menu's two links come first, then what waits.
    for (let count = 0; count < 3; count += 1) await page.keyboard.press('Tab');
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/\/jobs\/6$/);
  });

  test('the ring shows where the keyboard is', async ({ ownersPage: page }) => {
    const link = page.getByRole('link', { name: 'History' });
    for (let count = 0; count < 2; count += 1) await page.keyboard.press('Tab');
    await expect(link).toBeFocused();
    await expect(link).toHaveCSS('outline-style', 'solid');
    await page.keyboard.press('Enter');
    await expect(page.getByRole('heading', { name: 'History' })).toBeVisible();
    // The screen has the focus, which needs no ring: nobody tabbed to it.
    const screen = page.locator(':focus').filter({ has: page.getByRole('table') });
    await expect(screen).toHaveCSS('outline-style', 'none');
  });

  test('a row opens its job, and the ticket in it the ticket', async ({ ownersPage: page }) => {
    // The tests stay off the internet, so this stands in for Linear.
    await page.context().route('https://linear.app/**', (route) => route.fulfill({ body: 'Hi' }));
    const row = page.getByRole('row').filter({ hasText: 'Password reset' });
    const newTab = page.waitForEvent('popup');
    await row.getByRole('link', { name: 'LIN-463' }).click();
    await expect(await newTab).toHaveURL('https://linear.app/acme/issue/LIN-463');
    await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible();

    // Beside the links, the row itself is one to its job.
    await row.click();
    await expect(page).toHaveURL(/\/jobs\/7$/);
  });
});

test('an empty Leo says that nothing waits, and shows the steps', async ({ ownersPage: page }) => {
  await expect(page.getByText('Nothing is waiting on you.')).toBeVisible();
  await expect(page.getByRole('columnheader', { name: 'Implement a feature' })).toBeVisible();
  await expect(page.getByRole('columnheader', { name: 'Watch CI' })).toBeAttached();
  await expectAccessible(page);
});
