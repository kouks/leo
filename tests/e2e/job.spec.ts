import { expect, type Locator } from '@playwright/test';

import { activityOf, runOf } from './activityTab';
import { expectAccessible, test } from './leoTest';

test.use({ leoArgs: ['--fake'] });

test('a job can be opened, followed and left again', async ({ ownersPage: page }) => {
  await page.getByRole('link', { name: /CSV export ?, Spec, Working$/ }).click();
  await expect(page).toHaveURL(/\/jobs\/11$/);
  await expect(page).toHaveTitle('CSV export · Leo');
  const status = (word: string) =>
    page.getByRole('main').locator('header').getByText(word, { exact: true });
  await expect(status('Working')).toBeVisible();
  await expect(page.getByText('11 · LIN-482 · acme/web')).toBeVisible();
  await expect(page.getByRole('listitem').filter({ hasText: /^Spec, working$/ })).toBeVisible();
  await expectAccessible(page);

  // It goes on by itself, until it needs the owner.
  await expect(runOf(page, 'Spec Working').lines.last()).toContainText('Started');
  const { header, lines } = runOf(page, 'Spec Question');
  await expect(header).toBeVisible({ timeout: 15_000 });
  await expect(lines.first()).toContainText('Should the export include archived rows?');
  await expect(lines.nth(1)).toContainText('Read src/table/columns.ts');
  await expect(status('Question')).toBeVisible();

  await page.getByRole('link', { name: 'Dashboard', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Needs you' })).toBeVisible();
});

/** How much of something is out of sight to the right, in pixels. */
const hiddenWidth = (part: Locator) =>
  part.evaluate(({ scrollWidth, clientWidth }) => scrollWidth - clientWidth);

test('a job that was sent back says so at a glance', async ({ leo, ownersPage: page }) => {
  await page.goto(new URL('/jobs/8', leo.link).href);
  await expect(page.getByText('8 · LIN-471 · acme/web · round 3 of 3')).toBeVisible();
  await expect(activityOf(page).getByRole('button')).toHaveText([
    /^Build round 3 Working/,
    /^Checks round 2 Failed Back to Build ?1 of 212 tests failed/,
    /^Build round 2 Done/,
    /^Review Changes requested Back to Build ?The limiter also counts successful logins/,
    /^Checks round 1 Passed/,
    /^Build round 1 Done/,
    /^Spec Done/,
  ]);
  const working = runOf(page, 'Build round 3 Working');
  await expect(working.header).toHaveAttribute('aria-expanded', 'true');
  await expect(working.lines.first()).toContainText('Edited src/auth/limiter.ts');

  const review = runOf(page, 'Review Changes requested Back to Build');
  await expect(review.header).toHaveAttribute('aria-expanded', 'false');
  await review.header.focus();
  await page.keyboard.press('Enter');
  await expect(review.header).toHaveAttribute('aria-expanded', 'true');
  await expect(review.lines).toHaveText([
    /Changes requested: The limiter also counts successful logins/,
    /Read src\/auth\/limiter\.ts/,
    /Read the diff/,
    /Started/,
  ]);
  await expect(review.lines.first()).toBeInViewport();
  const checks = runOf(page, 'Checks round 2 Failed Back to Build');
  await checks.header.click();
  await expect(checks.lines.nth(1)).toContainText('Running npm run lint');
  const found = checks.run.getByText('1 of 212 failed');
  await expect(found).toBeInViewport();
  await checks.header.click();
  await expect(found).not.toBeInViewport();
  // What this run changed, and not all that the job did.
  const fix = runOf(page, 'Build round 2 Done');
  await expect(fix.header).toContainText('1 file, +6 −2');
  await fix.header.click();
  await fix.run.getByRole('button', { name: 'src/auth/limiter.ts' }).click();
  await expect(fix.run.getByRole('region', { name: 'src/auth/limiter.ts' })).toContainText('zcard');
  expect(await hiddenWidth(page.locator('html'))).toBe(0);
  await expectAccessible(page);

  // The job goes on. The run that ended shuts, and what the owner opened stays open.
  const next = runOf(page, 'Checks round 3 Working');
  await expect(next.header).toHaveAttribute('aria-expanded', 'true', { timeout: 20_000 });
  const built = runOf(page, 'Build round 3 Done');
  await expect(built.header).toHaveAttribute('aria-expanded', 'false');
  await expect(review.header).toHaveAttribute('aria-expanded', 'true');
});

test('a job has its spec', async ({ leo, ownersPage: page }) => {
  await page.goto(new URL('/jobs/8', leo.link).href);
  await page.getByRole('tab', { name: 'Activity' }).focus();
  await page.keyboard.press('ArrowRight');
  const spec = page.getByRole('tabpanel', { name: 'Spec' });
  await expect(spec).toContainText('Limit sign-in attempts to 5 per 15 minutes');
  await expect(spec.getByRole('listitem')).toHaveCount(3);
  await expectAccessible(page);
});

test('what a job changed can be read file by file', async ({ leo, ownersPage: page }) => {
  await page.goto(new URL('/jobs/8', leo.link).href);
  await page.getByRole('tab', { name: 'Diff' }).click();
  const files = page.getByRole('list', { name: 'Changed files' }).getByRole('button');
  await expect(files).toHaveText([
    'src/auth/limiter.ts+6 −2',
    'src/routes/login.ts+3',
    'test/limiter.test.ts+2 −1',
  ]);
  await expect(files.first()).toHaveAttribute('aria-pressed', 'true');
  const lines = page.getByRole('region', { name: 'src/auth/limiter.ts' });
  await expect(lines.getByRole('row').nth(1)).toHaveText("- 2import { config } from '../config';");
  await expect(lines.getByRole('row').nth(2)).toContainText('+ 2import { ATTEMPTS');
  // A long line stays in the box, on a phone too.
  expect(await hiddenWidth(lines)).toBeGreaterThan(0);
  expect(await hiddenWidth(page.locator('html'))).toBe(0);
  await expectAccessible(page);

  await files.nth(1).focus();
  await page.keyboard.press('Enter');
  await expect(files.nth(1)).toHaveAttribute('aria-pressed', 'true');
  await expect(files.first()).toHaveAttribute('aria-pressed', 'false');
  await expect(page.getByRole('region', { name: 'src/routes/login.ts' })).toContainText('429');
});

test('a failed check opens to its output, until the next ones pass', async ({
  leo,
  ownersPage: page,
}) => {
  await page.goto(new URL('/jobs/8', leo.link).href);
  await page.getByRole('tab', { name: 'Checks' }).click();
  const checks = page.getByRole('tabpanel', { name: 'Checks' });
  await checks.getByRole('button', { name: 'Tests 1 of 212 failed' }).click();
  await expect(checks.getByText('expected 200 to be 429')).toBeVisible();
  await expectAccessible(page);

  const all = ['Tests 212 passed', 'Lint Passed', 'Types Passed'];
  await expect(checks.getByRole('listitem')).toHaveText(all, { timeout: 25_000 });
});

test('a job that only began has nothing to show yet', async ({ leo, ownersPage: page }) => {
  await page.goto(new URL('/jobs/11', leo.link).href);
  await page.getByRole('tab', { name: 'Diff' }).click();
  await expect(page.getByText('No changes yet')).toBeVisible();
  await page.getByRole('tab', { name: 'Checks' }).click();
  await expect(page.getByText('Not run yet')).toBeVisible();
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
