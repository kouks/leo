import { expect, type Page } from '@playwright/test';

import { serveLeo } from './leoProcess';
import { test } from './leoTest';
import { leoEnv, poster, startJobWith, startLongJob, status } from './realJob';

test.use({ leoEnv });

test('a job that is stopped ends its agent', async ({ home, ownersPage: page }) => {
  const isAtWork = await startLongJob(home);
  expect(isAtWork()).toBe(true);
  await page.getByRole('link', { name: /Fix sum/ }).click();
  await expect(status(page, 'Working')).toBeVisible();

  await page.getByRole('button', { name: 'Stop' }).click();
  await page.getByRole('button', { name: 'Stop job' }).click();
  await expect(status(page, 'Stopped')).toBeVisible();
  await expect.poll(isAtWork).toBe(false);
  const activity = page.getByRole('tabpanel', { name: 'Activity' });
  await expect(activity.getByRole('listitem').first()).toContainText('Stopped by you');
});

/** Says something to the agent of the job on screen. */
const say = async (page: Page, text: string) => {
  const box = page.getByRole('textbox', { name: 'Message the agent' });
  await box.fill(text);
  await page.getByRole('button', { name: 'Send' }).click();
  await expect(box).toHaveValue('');
};

test('an agent hears its owner while it works', async ({ home, leo, ownersPage: page }) => {
  const isAtWork = await startJobWith(home, 'Listen.', 'started');
  await page.getByRole('link', { name: /Fix sum/ }).click();
  await say(page, 'Floats are fine');
  const activity = page.getByRole('tabpanel', { name: 'Activity' });
  await expect(activity).toContainText('You: Floats are fine');
  // It was not stopped for this: the same agent goes on, and does what it was told.
  await expect(status(page, 'Done')).toBeVisible({ timeout: 20_000 });
  expect(isAtWork()).toBe(false);
  await page.getByRole('tab', { name: 'Spec' }).click();
  await expect(page.getByRole('tabpanel')).toContainText('Make sum add. Also: Floats are fine.');

  const late = await poster(page, leo.link)('/api/jobs/1/message', { text: 'One more thing' });
  expect(late.status()).toBe(409);
  expect(await late.json()).toEqual({ error: 'The job is over.' });
});

test('a message that no agent has read survives a restart', async ({ home, leo, page }) => {
  await startLongJob(home);
  await page.goto(leo.link);
  const said = await poster(page, leo.link)('/api/jobs/1/message', { text: 'Floats are fine' });
  expect(said.status()).toBe(204);
  await leo.stop();

  const next = await serveLeo(home, ['--port', '0'], leoEnv);
  await page.goto(next.link);
  await page.goto(new URL('/jobs/1', next.link).href);
  await expect(status(page, 'Done')).toBeVisible({ timeout: 20_000 });
  await expect(page.getByRole('tabpanel')).toContainText('You: Floats are fine');
  await page.getByRole('tab', { name: 'Spec' }).click();
  const spec = 'After a break, make sum add. Also: Floats are fine.';
  await expect(page.getByRole('tabpanel')).toContainText(spec);
  await next.stop();
});

test('an interrupted job waits for its owner, over a restart too', async ({ home, leo, page }) => {
  const isAtWork = await startLongJob(home);
  await page.goto(leo.link);
  await page.getByRole('link', { name: /Fix sum/ }).click();
  await page.getByRole('button', { name: 'Interrupt' }).click();
  await expect(status(page, 'Paused')).toBeVisible();
  const activity = page.getByRole('tabpanel', { name: 'Activity' });
  await expect(activity.getByRole('listitem').first()).toContainText('Interrupted by you');
  await expect.poll(isAtWork).toBe(false);
  await say(page, 'Floats are fine');
  await leo.stop();

  const next = await serveLeo(home, ['--port', '0'], leoEnv);
  await page.goto(next.link);
  await page.goto(new URL('/jobs/1', next.link).href);
  await expect(status(page, 'Paused')).toBeVisible();
  await expect(activity.getByRole('listitem').first()).toContainText('You: Floats are fine');
  await page.getByRole('button', { name: 'Resume' }).click();
  await expect(status(page, 'Done')).toBeVisible({ timeout: 20_000 });
  await page.getByRole('tab', { name: 'Spec' }).click();
  const spec = 'After a break, make sum add. Also: Floats are fine.';
  await expect(page.getByRole('tabpanel')).toContainText(spec);
  await next.stop();
});
