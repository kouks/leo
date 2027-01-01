import { expect, type Page } from '@playwright/test';

import { serveLeo } from './leoProcess';
import { test } from './leoTest';
import { leoEnv, startJobWith, status } from './realJob';

test.use({ leoEnv });

const activity = (page: Page) => page.getByRole('tabpanel', { name: 'Activity' });
const usage = (page: Page, percent: number) =>
  page.getByRole('img', { name: `Plan usage ${percent} percent` });

/** The job waits for the limit's reset, and Leo says until when. */
const expectHeld = async (page: Page) => {
  await expect(status(page, 'Paused')).toBeVisible();
  const last = activity(page).getByRole('listitem').first();
  await expect(last).toContainText(/Paused: usage limit, resumes .*\d\d:\d\d/);
  await expect(usage(page, 100)).toBeVisible();
  await expect(page.getByRole('navigation')).toContainText(/100% · resets .*\d\d:\d\d/);
};

/** It goes on by itself, in the session that it had. */
const expectFinished = async (page: Page) => {
  await expect(status(page, 'Done')).toBeVisible({ timeout: 40_000 });
  await expect(usage(page, 1)).toBeVisible();
  await expect(activity(page)).toContainText('Resumed');
  await page.getByRole('tab', { name: 'Spec' }).click();
  await expect(page.getByRole('tabpanel')).toContainText('After a break, make sum add.');
};

test('a job waits for the usage limit to reset', async ({ home, ownersPage: page }) => {
  await startJobWith(home, 'Run out for 6 seconds.', 'ran-out');
  await page.getByRole('link', { name: /Fix sum/ }).click();
  await expectHeld(page);
  await expectFinished(page);
});

test('the usage limit outlasts a restart', async ({ home, leo, page }) => {
  await startJobWith(home, 'Run out for 12 seconds.', 'ran-out');
  await page.goto(leo.link);
  await page.getByRole('link', { name: /Fix sum/ }).click();
  await expectHeld(page);
  await leo.stop();

  const next = await serveLeo(home, ['--port', '0'], leoEnv);
  await page.goto(next.link);
  await page.goto(new URL('/jobs/1', next.link).href);
  await expectHeld(page);
  await expectFinished(page);
  await next.stop();
});
