import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

import { expect, type Page } from '@playwright/test';

import { runLeo, serveLeo } from './leoProcess';
import { expectAccessible, test } from './leoTest';
import { git, makeToyRepository } from './toyRepository';

/** Everything here is real but Claude: the clone, the commits, npm and the Agent SDK. */
const leoEnv = {
  LEO_CLAUDE_PATH: path.join(import.meta.dirname, 'fakeClaude.ts'),
  OWNERS_SECRET: 'nobody may see this',
};
test.use({ leoEnv });

/** Makes the toy repository and a task for it, and returns the command that starts the job. */
const prepare = (home: string, task: string) => {
  const folder = path.dirname(home);
  const toy = path.join(folder, 'toy');
  makeToyRepository(toy);
  const file = path.join(folder, 'task.md');
  writeFileSync(file, task);
  return { toy, command: ['start', 'implement-feature', '--repo', toy, '--task', file] };
};

const status = (page: Page, name: string) =>
  page.getByRole('main').locator('header').getByText(name, { exact: true });

test('a job takes a task to a reviewed commit', async ({ home, leo, ownersPage: page }) => {
  const { toy, command } = prepare(home, '# Fix sum\n\n- sum(1, 2) is 3\n');

  const tooEarly = await runLeo(home, command);
  expect(tooEarly).toMatchObject({ code: 1, lines: '' });
  expect(tooEarly.complaints).toContain('Leo has no Claude token');
  expect(await runLeo(home, ['token'], 'sk-ant-oat01-fake\n')).toMatchObject({ code: 0 });
  const { origin } = new URL(leo.link);
  expect(await runLeo(home, command)).toMatchObject({ code: 0, lines: `${origin}/jobs/1\n` });

  await page.getByRole('link', { name: /Fix sum/ }).click();
  await expect(page.getByText(`1 · task · ${toy} · round 2 of 3`)).toBeVisible({ timeout: 20_000 });
  await expect(status(page, 'Done')).toBeVisible({ timeout: 20_000 });
  const activity = page.getByRole('tabpanel', { name: 'Activity' });
  await expect(activity).toContainText('Running npm run lint');
  await expect(activity).toContainText('Edited sum.js');
  await expect(activity).toContainText('Build, round 2. From Checks: Lint failed');
  await expect(activity).toContainText('Review, round 1');
  await expect(activity).toContainText('Evaluate: skipped');
  const about = page.getByRole('complementary', { name: 'About the job' });
  await expect(about.getByRole('listitem')).toHaveText([/^task Fix sum$/, `${toy} toy`]);
  // Two rounds of build and one each of spec and review, a thousand tokens every time.
  await expect(about).toContainText('Usage4k tokens');
  await expectAccessible(page);
  await page.getByRole('tab', { name: 'Spec' }).click();
  const spec = page.getByRole('tabpanel', { name: 'Spec' });
  await expect(spec).toContainText('Make sum add.');
  await expect(spec.getByRole('listitem')).toHaveText(['sum(1, 2) is 3']);
  await expectAccessible(page);

  await page.getByRole('tab', { name: 'Checks' }).click();
  const checks = page.getByRole('tabpanel', { name: 'Checks' }).getByRole('listitem');
  await expect(checks).toHaveText(['Tests Passed', 'Lint Passed', 'Types Passed']);

  const mirrors = path.join(home, 'mirrors');
  const mirror = path.join(mirrors, readdirSync(mirrors)[0] ?? '');
  expect(git(mirror, 'log', '--format=%an: %s', 'leo/1-fix-sum', '--not', 'refs/leo/base/1')).toBe(
    'Leo: Fix sum, round 2\nLeo: Fix sum, round 1',
  );
  expect(git(toy, 'log', '--all', '--format=%s')).toBe('Start');
  expect(git(toy, 'status', '--short')).toBe('');
});

/** Posts to the API as the web does. */
const poster = (page: Page, link: string) => {
  const { origin } = new URL(link);
  return (target: string, data?: object) =>
    page.request.post(origin + target, { headers: { origin }, ...(data && { data }) });
};

/** Starts a job whose first agent leaves `mark`. Returns a way to tell whether it still runs. */
const startJobWith = async (home: string, task: string, markName: string) => {
  await runLeo(home, ['token'], 'sk-ant-oat01-fake\n');
  const started = await runLeo(home, prepare(home, `# Fix sum\n\n${task}\n`).command);
  expect(started).toMatchObject({ code: 0, complaints: '' });
  const mark = path.join(home, 'jobs', '1', 'home', markName);
  await expect.poll(() => existsSync(mark), { timeout: 20_000 }).toBe(true);
  const pid = Number(readFileSync(mark, 'utf8'));
  return () => {
    try {
      return process.kill(pid, 0);
    } catch {
      return false;
    }
  };
};

/** Its first agent never ends. */
const startLongJob = (home: string) => startJobWith(home, 'Take long.', 'started');

test('the changes of a job follow it', async ({ home, leo, ownersPage: page }) => {
  await runLeo(home, ['token'], 'sk-ant-oat01-fake\n');
  const { command } = prepare(home, '# Fix sum\n\n- sum(1, 2) is 3\n');
  await runLeo(home, command);
  await page.goto(new URL('/jobs/1', leo.link).href);
  await page.getByRole('tab', { name: 'Diff' }).click();

  // The tab stays open while the agent commits, and commits again after the failed lint.
  const rows = page.getByRole('region', { name: 'sum.js' }).getByRole('row');
  const after = [
    '- 1export const sum = (a, b) => a - b;',
    '+ 1export const sum = (a, b) => a + b;',
  ];
  await expect(rows).toHaveText(after, { timeout: 25_000 });
  await expect(page.getByRole('button', { name: 'sum.js' })).toHaveText('sum.js+1 −1');
  await expectAccessible(page);
});

test('a job that is stopped ends its agent', async ({ home, leo, ownersPage: page }) => {
  const isAtWork = await startLongJob(home);
  expect(isAtWork()).toBe(true);
  await page.getByRole('link', { name: /Fix sum/ }).click();
  await expect(status(page, 'Working')).toBeVisible();

  // The button comes with the job controls.
  expect((await poster(page, leo.link)('/api/jobs/1/stop')).status()).toBe(204);
  await expect(status(page, 'Stopped')).toBeVisible();
  await expect.poll(isAtWork).toBe(false);
  const activity = page.getByRole('tabpanel', { name: 'Activity' });
  await expect(activity.getByRole('listitem').first()).toContainText('Stopped by you');
});

test('an agent goes on with its session after Leo was stopped', async ({ home, leo, page }) => {
  const isAtWork = await startLongJob(home);
  await leo.stop();
  expect(isAtWork()).toBe(false);

  const next = await serveLeo(home, ['--port', '0'], leoEnv);
  await page.goto(next.link);
  await page.goto(new URL('/jobs/1', next.link).href);
  await expect(status(page, 'Done')).toBeVisible({ timeout: 20_000 });
  await page.getByRole('tab', { name: 'Spec' }).click();
  // Only the session that had begun knows its task.
  await expect(page.getByRole('tabpanel')).toContainText('After a break, make sum add.');
  await next.stop();
});

test('an agent hears its owner while it works', async ({ home, leo, ownersPage: page }) => {
  const isAtWork = await startJobWith(home, 'Listen.', 'started');
  await page.getByRole('link', { name: /Fix sum/ }).click();
  const say = (text: string) => poster(page, leo.link)('/api/jobs/1/message', { text });
  expect((await say('Floats are fine')).status()).toBe(204);
  const activity = page.getByRole('tabpanel', { name: 'Activity' });
  await expect(activity).toContainText('You: Floats are fine');
  // It was not stopped for this: the same agent goes on, and does what it was told.
  await expect(status(page, 'Done')).toBeVisible({ timeout: 20_000 });
  expect(isAtWork()).toBe(false);
  await page.getByRole('tab', { name: 'Spec' }).click();
  await expect(page.getByRole('tabpanel')).toContainText('Make sum add. Also: Floats are fine.');

  const late = await say('One more thing');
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
  const act = (link: string, action: string, data?: object) =>
    poster(page, link)(`/api/jobs/1/${action}`, data).then((answer) => answer.status());
  expect(await act(leo.link, 'interrupt')).toBe(204);
  await page.getByRole('link', { name: /Fix sum/ }).click();
  await expect(status(page, 'Paused')).toBeVisible();
  const activity = page.getByRole('tabpanel', { name: 'Activity' });
  await expect(activity.getByRole('listitem').first()).toContainText('Interrupted by you');
  await expect.poll(isAtWork).toBe(false);
  expect(await act(leo.link, 'pause')).toBe(409);
  expect(await act(leo.link, 'message', { text: 'Floats are fine' })).toBe(204);
  await leo.stop();

  const next = await serveLeo(home, ['--port', '0'], leoEnv);
  await page.goto(next.link);
  await page.goto(new URL('/jobs/1', next.link).href);
  await expect(status(page, 'Paused')).toBeVisible();
  await expect(activity.getByRole('listitem').first()).toContainText('You: Floats are fine');
  expect(await act(next.link, 'resume')).toBe(204);
  await expect(status(page, 'Done')).toBeVisible({ timeout: 20_000 });
  await page.getByRole('tab', { name: 'Spec' }).click();
  const spec = 'After a break, make sum add. Also: Floats are fine.';
  await expect(page.getByRole('tabpanel')).toContainText(spec);
  await next.stop();
});

test('a job that asks waits for its owner, and its agent is gone', async ({ home, leo, page }) => {
  const isAtWork = await startJobWith(home, 'Ask first.', 'asked');
  await expect.poll(isAtWork).toBe(false);

  const looksWaiting = async (link: string) => {
    await page.goto(link);
    const ask = page.getByRole('region', { name: 'Needs you' }).getByRole('link');
    await expect(ask).toContainText('What should sum take?');
    await ask.click();
    await expect(status(page, 'Question')).toBeVisible();
    const lines = page.getByRole('tabpanel', { name: 'Activity' }).getByRole('listitem');
    await expect(lines.first()).toContainText('Spec: What should sum take?');
  };
  await looksWaiting(leo.link);
  await leo.stop();
  const next = await serveLeo(home, ['--port', '0'], leoEnv);
  await looksWaiting(next.link);
  await next.stop();
});

test('an answer over the API moves a job on, once', async ({ home, leo, ownersPage: page }) => {
  await startJobWith(home, 'Ask first.', 'asked');
  const { origin } = new URL(leo.link);
  type Items = readonly { readonly id: string; readonly ask: object }[];
  const inbox = async () => (await (await page.request.get(`${origin}/api/inbox`)).json()) as Items;
  await expect.poll(inbox).toHaveLength(1);
  const [item] = await inbox();
  expect(item).toMatchObject({
    jobName: 'Fix sum',
    stepName: 'Spec',
    ask: { kind: 'question', choices: [{ label: 'Numbers' }, { label: 'Text too' }] },
  });

  const answer = async (data: object) =>
    (await poster(page, origin)(`/api/inbox/${item?.id}/resolve`, data)).status();
  expect(await answer({ choice: 'Everything' })).toBe(400);
  expect(await inbox()).toEqual([item]);
  expect(await answer({ choice: 'Text too' })).toBe(204);
  expect(await answer({ choice: 'Numbers' })).toBe(409);
  expect(await inbox()).toEqual([]);

  // The agent goes on with what it was told.
  await page.getByRole('link', { name: /Fix sum/ }).click();
  await expect(status(page, 'Done')).toBeVisible({ timeout: 20_000 });
  await expect(page.getByRole('tabpanel')).toContainText('You: Text too');
  await page.getByRole('tab', { name: 'Spec' }).click();
  await expect(page.getByRole('tabpanel')).toContainText('It takes: Text too.');
});

test('a command is allowed once, and then for good', async ({ home, leo, ownersPage: page }) => {
  test.slow();
  await runLeo(home, ['token'], 'sk-ant-oat01-fake\n');
  const { command } = prepare(home, '# Fix sum\n\nAsk to run.\n');
  await runLeo(home, command);
  await page.goto(new URL('/jobs/1', leo.link).href);
  const needsYou = page.getByRole('region', { name: 'Needs you' });
  const allow = async (name: string) => {
    await needsYou.getByRole('button', { name }).click({ timeout: 20_000 });
    await expect(status(page, 'Working')).toBeVisible({ timeout: 10_000 });
  };
  await expect(needsYou).toContainText('truncate --size=0 NOTES.md', { timeout: 20_000 });
  await expect(needsYou).toContainText('“Start the notes”');
  await allow('Allow once');
  // The lint sends the job back to the step, which has to ask again.
  await allow('Always allow truncate');
  await expect(status(page, 'Done')).toBeVisible({ timeout: 20_000 });
  const asked = page.getByRole('listitem').filter({ hasText: 'Build: Run this command?' });
  await expect(asked).toHaveCount(2);

  await runLeo(home, command);
  await page.goto(new URL('/jobs/2', leo.link).href);
  await expect(status(page, 'Done')).toBeVisible({ timeout: 20_000 });
  await expect(asked).toHaveCount(0);
  await page.getByRole('tab', { name: 'Diff' }).click();
  await expect(page.getByRole('button', { name: 'NOTES.md' })).toBeVisible();
});

test('a job needs a running Leo', async ({ home, leo }) => {
  await leo.stop();
  writeFileSync(path.join(path.dirname(home), 'task.md'), 'Anything');
  const task = path.join(path.dirname(home), 'task.md');
  const { code, complaints } = await runLeo(home, ['start', 'x', '--repo', '.', '--task', task]);
  expect({ code, complaints }).toEqual({
    code: 1,
    complaints: 'Leo is not running. Start it with `pnpm leo serve`.\n',
  });
});
