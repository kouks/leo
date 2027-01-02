import { expect, type Locator, type Page } from '@playwright/test';

import { serveLeo } from './leoProcess';
import { expectAccessible, test } from './leoTest';

const tab = (page: Page, name: string | RegExp) =>
  page.getByRole('navigation', { name: 'Views' }).getByRole('link', { name });
const button = (page: Page, name: string | RegExp) =>
  page.getByRole('button', { name, exact: true });
const row = (page: Page, name: string) => page.getByRole('rowheader', { name: new RegExp(name) });
const group = (page: Page, name: string) =>
  page.getByRole('table', { name, exact: true }).getByRole('rowheader');

/** Presses Tab until this has the focus, as far as a patient owner would. */
const tabTo = async (page: Page, control: Locator) => {
  for (let count = 0; count < 25; count += 1) {
    await page.keyboard.press('Tab');
    if (await control.evaluate((element) => element === document.activeElement)) return;
  }
  throw new Error('The keyboard does not get there');
};

test.describe('with jobs', () => {
  test.use({ leoArgs: ['--fake'] });

  test('jobs move by themselves, and one starts to wait', async ({ ownersPage: page }) => {
    const needsYou = page.getByRole('region', { name: 'Needs you' });
    const asks = needsYou.getByRole('link');
    await expect(asks).toHaveCount(2);
    await expect(asks.first()).toContainText('Approve this change?');
    await expect(asks.first()).toContainText('Dark mode settings · Your review');
    await expect(asks.last()).toContainText('Run this command?');
    await expect(page.getByRole('link', { name: 'Jobs 2 waiting for you' })).toBeVisible();
    await expect(tab(page, 'Needs you 2')).toBeVisible();
    await expect(page.getByRole('link', { name: /Search bug ?, Review, Working$/ })).toBeVisible();
    await expect(page.getByText('Email digest')).toBeHidden();
    await expectAccessible(page);

    // Nobody reloads the page from here on.
    await expect(page.getByRole('link', { name: /Search bug ?, Evaluate, Working$/ })).toBeVisible({
      timeout: 10_000,
    });
    await expect(asks).toHaveCount(3, { timeout: 10_000 });
    await expect(asks.last()).toContainText('CSV export · Spec');
    await expect(page.getByRole('link', { name: 'Jobs 3 waiting for you' })).toBeVisible();
  });

  test('a job leaves for the finished ones as it finishes', async ({ leo, ownersPage: page }) => {
    // Where they were before they became a view.
    await page.goto(new URL('/history', leo.link).href);
    await expect(page).toHaveURL(/\/\?view=finished$/);
    const jobs = page.getByRole('rowheader');
    const before = ['4 Date filter', '3 Avatar upload', '2 Team invites', '1 Email digest'];
    await expect(jobs).toHaveText(before);
    await expectAccessible(page);

    // Nobody reloads the page from here on.
    await expect(jobs).toHaveText(['9 Search bug', ...before], { timeout: 30_000 });
    await tab(page, /^Active/).click();
    await expect(row(page, 'Dark mode')).toBeVisible();
    await expect(page.getByText('Search bug')).toBeHidden();
    await tab(page, 'All').click();
    await expect(row(page, 'Search bug , Watch CI, Done')).toBeVisible();
    await expectAccessible(page);
  });

  test('the keyboard reaches and opens a job', async ({ ownersPage: page }) => {
    const ask = page.getByRole('link', { name: /Approve this change/ });
    await expect(ask).toBeVisible();
    await tabTo(page, tab(page, 'Finished'));
    await expect(tab(page, 'Finished')).toHaveCSS('outline-style', 'solid');
    // The other views, the filters and Display come before what waits.
    await tabTo(page, ask);
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/\/jobs\/6$/);
    // The screen has the focus, which needs no ring: nobody tabbed to it.
    await expect(page.locator(':focus')).toHaveCSS('outline-style', 'none');
  });

  test('a row opens its job, and the ticket in it the ticket', async ({ ownersPage: page }) => {
    // The tests stay off the internet, so this stands in for Linear.
    await page.context().route('https://linear.app/**', (route) => route.fulfill({ body: 'Hi' }));
    const reset = page.getByRole('row').filter({ hasText: 'Password reset' });
    const newTab = page.waitForEvent('popup');
    await reset.getByRole('link', { name: 'LIN-463' }).click();
    await expect(await newTab).toHaveURL('https://linear.app/acme/issue/LIN-463');
    await expect(page.getByRole('heading', { name: 'Jobs', exact: true })).toBeVisible();

    // Beside the links, the row itself is one to its job.
    await reset.click();
    await expect(page).toHaveURL(/\/jobs\/7$/);
  });

  test('filters change the rows, and a job leads back to them', async ({ ownersPage: page }) => {
    await tab(page, 'Finished').click();
    await button(page, 'Filter').click();
    await expectAccessible(page);
    await page.getByRole('menuitem', { name: /^Failed or stopped/ }).click();
    const jobs = page.getByRole('rowheader');
    await expect(jobs).toHaveText(['3 Avatar upload', '2 Team invites']);

    await button(page, 'Failed, Stopped').click();
    await page.getByRole('menuitemcheckbox', { name: /^Stopped/ }).click();
    await expectAccessible(page);
    await page.keyboard.press('Escape');
    await expect(jobs).toHaveText(['2 Team invites']);

    const address = page.url();
    await page.reload();
    await expect(jobs).toHaveText(['2 Team invites']);
    await jobs.getByRole('link').click();
    const main = page.getByRole('main');
    await expect(main).toContainText('Failed: The agent’s container ran out of memory');
    await page.reload();
    await main.getByRole('link', { name: 'Jobs' }).click();
    await expect(page).toHaveURL(address);
    await expect(jobs).toHaveText(['2 Team invites']);

    // Back to the job, to the jobs, and then to the filters before.
    for (let count = 0; count < 3; count += 1) await page.goBack();
    await expect(jobs).toHaveText(['3 Avatar upload', '2 Team invites']);
    await button(page, 'Reset').click();
    await expect(jobs).toHaveCount(4);
  });

  test('Display groups the jobs in a list', async ({ ownersPage: page }) => {
    await tab(page, 'All').click();
    await expect(page.getByRole('columnheader', { name: 'Watch CI' })).toBeAttached();
    await button(page, 'Display').click();
    await button(page, /Group by/).click();
    await page.getByRole('option', { name: 'Status' }).click();
    await expect(page.getByRole('toolbar', { name: 'Columns' })).toBeVisible();
    await expectAccessible(page);
    await page.keyboard.press('Escape');

    await expect(group(page, 'Paused')).toHaveText(['7 Password reset']);
    await expect(group(page, 'Failed')).toHaveText(['2 Team invites']);
    await expect(group(page, 'Done')).toContainText(['4 Date filter', '1 Email digest']);
    await expectAccessible(page);
    await page.reload();
    await expect(group(page, 'Paused')).toHaveText(['7 Password reset']);
  });
});

test('a view of the owner’s own stays until they delete it', async ({ home, leo, page }) => {
  await page.goto(leo.link);
  await expect(page.getByText('No jobs in this view.')).toBeVisible();
  await expectAccessible(page);

  // "Save view" on one of Leo's views makes a new one.
  await button(page, 'Display').click();
  await button(page, /Group by/).click();
  await page.getByRole('option', { name: 'Repository' }).click();
  await page.keyboard.press('Escape');
  await button(page, 'Save view').click();
  await expectAccessible(page);
  await page.getByRole('textbox', { name: 'Name' }).fill('By repository');
  await page.keyboard.press('Enter');
  await expect(tab(page, 'By repository 0')).toHaveAttribute('aria-current', 'page');
  await expect(button(page, 'Save view')).toBeHidden();
  await expect(button(page, 'Filter')).toBeFocused();

  // On the owner's own, it saves the change.
  await button(page, 'Remove filter').click();
  await button(page, 'Save view').click();
  await expect(button(page, 'Save view')).toBeHidden();
  await button(page, 'View options').click();
  await page.getByRole('menuitem', { name: 'Rename' }).click();
  await page.getByRole('textbox', { name: 'Name' }).fill('Repositories');
  await page.keyboard.press('Enter');
  await expect(tab(page, 'Repositories 0')).toBeVisible();
  await expectAccessible(page);

  const address = new URL(page.url());
  await leo.stop();
  const again = await serveLeo(home, ['--port', address.port]);
  await page.goto(again.link);
  await tab(page, 'Repositories').click();
  await expect(page).toHaveURL(address.href);
  await expect(page.getByRole('group', { name: 'Status' })).toBeHidden();
  await button(page, 'Display').click();
  await expect(button(page, /Repository Group by/)).toBeVisible();
  await page.keyboard.press('Escape');

  await button(page, 'View options').click();
  await page.getByRole('menuitem', { name: 'Delete' }).click();
  await expectAccessible(page);
  await button(page, 'Delete view').click();
  await expect(tab(page, 'Active 0')).toBeFocused();
  await page.reload();
  await expect(tab(page, 'Active 0')).toBeVisible();
  await expect(tab(page, 'Repositories')).toBeHidden();
  await again.stop();
});
