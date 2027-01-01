import { expect } from '@playwright/test';

import { expectAccessible, test } from './leoTest';

test.use({ leoArgs: ['--fake'] });

test('a job can be opened, followed and left again', async ({ ownersPage: page }) => {
  await page.getByRole('link', { name: /CSV export ?, Spec, Working$/ }).click();
  await expect(page).toHaveURL(/\/jobs\/10$/);
  await expect(page).toHaveTitle('CSV export · Leo');
  const status = (word: string) => page.getByRole('main').getByText(word, { exact: true });
  await expect(status('Working')).toBeVisible();
  await expect(page.getByText('10 · LIN-482 · acme/web')).toBeVisible();
  await expect(page.getByRole('listitem').filter({ hasText: /^Spec, working$/ })).toBeVisible();
  await expectAccessible(page);

  // It goes on by itself, until it needs the owner.
  const lines = page.getByRole('tabpanel', { name: 'Activity' }).getByRole('listitem');
  await expect(lines.first()).toContainText('Spec: waiting for you', { timeout: 15_000 });
  await expect(lines.nth(1)).toContainText('Read src/table/columns.ts');
  await expect(status('Question')).toBeVisible();

  await page.getByRole('link', { name: 'Dashboard', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Needs you' })).toBeVisible();
});

test('a job that was sent back says so, and has its spec', async ({ leo, ownersPage: page }) => {
  await page.goto(new URL('/jobs/8', leo.link).href);
  await expect(page.getByText('8 · LIN-471 · acme/web · round 2 of 3')).toBeVisible();
  const activity = page.getByRole('tabpanel', { name: 'Activity' });
  await expect(activity).toContainText('Build, round 2. From Checks: 1 of 212 tests failed');

  await page.getByRole('tab', { name: 'Activity' }).focus();
  await page.keyboard.press('ArrowRight');
  const spec = page.getByRole('tabpanel', { name: 'Spec' });
  await expect(spec).toContainText('Limit sign-in attempts to 5 per 15 minutes');
  await expect(spec.getByRole('listitem')).toHaveCount(3);
  await expectAccessible(page);
});

test('what a job was given leads to its page', async ({ leo, ownersPage: page }) => {
  // The tests stay off the internet, so this stands in for Linear.
  await page
    .context()
    .route('https://linear.app/**', (route) => route.fulfill({ body: 'A ticket' }));
  await page.goto(new URL('/jobs/6', leo.link).href);
  const about = page.getByRole('complementary', { name: 'About the job' });
  const repository = about.getByRole('link', { name: 'GitHub: acme/web' });
  await expect(repository).toHaveAttribute('href', 'https://github.com/acme/web');

  const newTab = page.waitForEvent('popup');
  await about.getByRole('link', { name: 'Linear: LIN-455 Dark mode settings' }).click();
  await expect(await newTab).toHaveURL('https://linear.app/acme/issue/LIN-455');
  await expect(page).toHaveURL(/\/jobs\/6$/);

  await about.getByRole('link', { name: 'Implement a feature' }).click();
  await expect(page).toHaveURL(/\/templates\/implement-feature$/);
});

test('an unknown job says so', async ({ leo, page }) => {
  // The browser logs the 404 as an error, so this is not the page that must have none.
  await page.goto(leo.link);
  await page.goto(new URL('/jobs/99', leo.link).href);
  await expect(page.getByRole('heading', { name: 'Job not found' })).toBeVisible();
  await expectAccessible(page);
  await page.getByRole('link', { name: 'Go to the dashboard' }).click();
  await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible();
});
