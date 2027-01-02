import { expect, type Page } from '@playwright/test';

import { activityOf, runOf } from './activity';
import { expectAccessible, test } from './leoTest';

test.use({ leoArgs: ['--fake'] });

const status = (page: Page, name: string) =>
  page.getByRole('main').locator('header').getByText(name, { exact: true });
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const box = (page: Page) => page.getByRole('textbox', { name: 'Message Spec' });
const newest = (page: Page) => activityOf(page).getByRole('listitem').first();

test('an agent is told something, interrupted and resumed', async ({ ownersPage: page }) => {
  await page.getByRole('link', { name: /CSV export ?, Spec, Working$/ }).click();
  await expect(button(page, 'Send')).toBeDisabled();
  await box(page).fill('Skip archived rows');
  await box(page).press('Control+Enter');
  await expect(runOf(page, 'Spec Working').run).toContainText('You: Skip archived rows');
  await expect(box(page)).toHaveValue('');
  await expect(box(page)).toBeFocused();
  // The frame around it shows the focus already.
  await expect(box(page)).toHaveCSS('outline-style', 'none');
  await expect(status(page, 'Working')).toBeVisible();

  await button(page, 'Interrupt').focus();
  await page.keyboard.press('Enter');
  await expect(status(page, 'Paused')).toBeVisible();
  await expect(newest(page)).toContainText('Interrupted by you');
  await expect(button(page, 'Interrupt')).toBeDisabled();
  await expect(button(page, 'Interrupt')).toBeFocused();
  await expectAccessible(page);

  // A paused agent can be told what to do next.
  await box(page).fill('Ask me first');
  await button(page, 'Send').click();
  await expect(runOf(page, 'Spec Paused').lines.first()).toContainText('You: Ask me first');
  await button(page, 'Resume').click();
  await expect(status(page, 'Working')).toBeVisible();
  await expect(activityOf(page)).toContainText('Resumed');
  await expect(status(page, 'Question')).toBeVisible({ timeout: 15_000 });
  // Nobody hears a message now.
  await expect(box(page)).toHaveCount(0);
  // Off, but it can still be reached, to say why.
  await button(page, 'Stop').focus();
  await page.keyboard.press('Shift+Tab');
  await expect(page.getByRole('tooltip')).toHaveText('The job waits for your answer');
});

test('a job is stopped for good, once its owner is sure', async ({ leo, ownersPage: page }) => {
  await page.goto(new URL('/jobs/11', leo.link).href);
  await button(page, 'Stop').focus();
  await page.keyboard.press('Enter');
  await expect(button(page, 'Stop job')).toBeFocused();
  await expectAccessible(page);
  await page.keyboard.press('Escape');
  await expect(button(page, 'Stop')).toBeFocused();
  await expect(status(page, 'Working')).toBeVisible();

  await page.keyboard.press('Enter');
  await expect(button(page, 'Stop job')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(status(page, 'Stopped')).toBeVisible();
  await expect(newest(page)).toContainText('Stopped by you');
  for (const name of ['Pause', 'Stop']) await expect(button(page, name)).toBeDisabled();
  await expect(box(page)).toHaveCount(0);
  await expectAccessible(page);

  await page.getByRole('link', { name: 'Jobs', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Jobs', exact: true })).toBeVisible();
  await expect(page.getByRole('link', { name: /CSV export/ })).toHaveCount(0);
  await page.getByRole('link', { name: 'Finished' }).click();
  await expect(page.getByRole('row', { name: /CSV export/ })).toContainText('Stopped');
});
