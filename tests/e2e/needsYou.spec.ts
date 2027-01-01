import { expect, type Page } from '@playwright/test';

import { activityOf, cardOf, runOf } from './activity';
import { expectAccessible, test } from './leoTest';

test.use({ leoArgs: ['--fake'] });

const panel = (page: Page) => page.getByRole('region', { name: 'Needs you' });
const status = (page: Page, name: string) =>
  page.getByRole('main').locator('header').getByText(name, { exact: true });
/** Nobody can see or reach it, though it is still there to be opened again. */
const expectShut = (page: Page) => expect(panel(page)).not.toBeInViewport();

test('a permission is given by keyboard, and can be taken back', async ({ ownersPage: page }) => {
  await page.getByRole('link', { name: /Run this command/ }).click();
  const question = panel(page).getByRole('heading', { name: 'Run this command?' });
  await expect(question).toBeFocused();
  await expect(panel(page)).toContainText('npm install --save-dev fast-check');
  await expectAccessible(page);

  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  const always = page.getByRole('button', { name: 'Always allow npm install' });
  await expect(always).toBeFocused();
  await page.keyboard.press('Enter');
  await expectShut(page);
  const toast = page.getByRole('status').filter({ hasText: 'Always allowed' });
  await expect(toast).toBeVisible();
  await expectAccessible(page);
  // It was not sent yet, so there is nothing for Leo to undo.
  await toast.getByRole('button', { name: 'Undo' }).click();
  await expect(question).toBeFocused();
  await expect(always).toBeInViewport();
  await expect(status(page, 'Permission')).toBeVisible();

  await always.click();
  await expect(status(page, 'Working')).toBeVisible({ timeout: 10_000 });
  await expectShut(page);
  await expect(activityOf(page)).toContainText('You: Always allow Build to run npm install');
  await expect(page.getByRole('link', { name: 'Dashboard 1 waiting for you' })).toBeVisible();
});

test('an answer is on its way as soon as its owner leaves', async ({ leo, ownersPage: page }) => {
  await page.goto(new URL('/jobs/6', leo.link).href);
  const sendBack = panel(page).getByRole('button', { name: 'Send back to Build' });
  await expect(sendBack).toBeDisabled();
  await panel(page).getByRole('textbox', { name: 'What should change' }).fill('Keep the cookie');
  await sendBack.click();
  await page.getByRole('link', { name: 'Dashboard', exact: true }).click();
  await expect(
    page.getByRole('link', { name: /Dark mode settings ?, Build, Working$/ }),
  ).toBeVisible();
  await expect(page.getByText('Approve this change?')).toBeHidden();

  await page.goto(new URL('/jobs/6', leo.link).href);
  const review = runOf(page, 'Your review Changes requested Back to Build');
  await expect(review.header).toContainText('Keep the cookie');
  await review.header.click();
  await expect(review.lines.nth(1)).toContainText('You: Send back to Build. Keep the cookie');
  await expect(runOf(page, 'Build round 2 Working').lines.last()).toContainText('Started');
});

test('a change is approved, with all that it is in sight', async ({ leo, ownersPage: page }) => {
  await page.goto(new URL('/jobs/6', leo.link).href);
  await expect(panel(page)).toContainText('Let people choose a light, dark or system theme');
  await expect(panel(page)).toContainText('212 tests, lint and types passed');
  const files = panel(page).getByRole('list', { name: 'Changed files' }).getByRole('button');
  await expect(files).toHaveText([/^src\/auth\/session\.ts/, /^src\/settings\/theme\.tsx/]);
  const changeIn = (name: string) => panel(page).getByRole('region', { name });
  await expect(changeIn('src/auth/session.ts')).toContainText('isReady: true');
  await files.nth(1).click();
  await expect(changeIn('src/settings/theme.tsx')).toContainText('isReady: true');
  await expect(cardOf(page, 'Your review')).toHaveAttribute('aria-current', 'step');
  await expectAccessible(page);

  await panel(page).getByRole('button', { name: 'Approve', exact: true }).click();
  await expectShut(page);
  await expect(runOf(page, 'Your review Approved').header).toBeVisible({ timeout: 10_000 });
  await expect(cardOf(page, 'Your review')).not.toHaveAttribute('aria-current');
});

test('another tab that answers first shuts this one', async ({ leo, ownersPage: page }) => {
  const address = new URL('/jobs/11', leo.link).href;
  const other = await page.context().newPage();
  await Promise.all([page.goto(address), other.goto(address)]);
  for (const tab of [page, other]) await expect(panel(tab)).toBeVisible({ timeout: 15_000 });

  const field = panel(other).getByRole('textbox', { name: 'Another answer' });
  await field.fill('Ask in the dialog');
  await field.press('Enter');
  await other.close({ runBeforeUnload: true });
  await expectShut(page);
  await expect(status(page, 'Working')).toBeVisible();
  await expect(activityOf(page)).toContainText('You: Ask in the dialog');
});
