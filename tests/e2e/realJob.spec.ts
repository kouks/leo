import { readdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';

import { expect } from '@playwright/test';

import { activityOf, cardOf, expectSpec, runOf } from './activity';
import { containersOf, docker, networksOf, volumesOf } from './docker';
import { runLeo, serveLeo } from './leoProcess';
import { expectAccessible, test } from './leoTest';
import { hostEnv, leoEnv, poster, prepare, startJobWith, startLongJob, status } from './realJob';
import { git } from './toyRepository';

test.use({ leoEnv });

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
  const activity = activityOf(page);
  await expect(activity).toContainText('Running npm run lint');
  await expect(activity).toContainText('Edited sum.js');
  const failed = runOf(page, 'Checks round 1 Failed Back to Build');
  await expect(failed.header).toContainText('Lint failed');
  await expect(runOf(page, 'Review Done').header).toBeVisible();
  await expect(runOf(page, 'Evaluate Safe').header).toContainText('Skipped');
  const about = page.getByRole('complementary', { name: 'About the job' });
  await expect(about.getByRole('listitem')).toHaveText([/^task Fix sum$/, `${toy} toy`]);
  // Two rounds of build and one each of spec and review, a thousand tokens every time.
  await expect(about).toContainText('Usage4k tokens');
  await expectAccessible(page);
  await expect(cardOf(page, 'Build')).toContainText('2×');
  await expect(cardOf(page, 'Checks')).toContainText('2×');
  await expectSpec(page, 'Make sum add.');
  const points = runOf(page, 'Spec Done').run.getByRole('list').first();
  await expect(points.getByRole('listitem')).toHaveText(['sum(1, 2) is 3']);

  await failed.header.click();
  await expect(failed.run.getByText('sum.js: no semicolon')).toBeVisible();
  const passed = runOf(page, 'Checks round 2 Passed');
  await passed.header.click();
  const checks = passed.run.getByRole('list').first().getByRole('listitem');
  await expect(checks).toHaveText(['Tests 1 passed', 'Lint Passed', 'Types Passed']);
  await expectAccessible(page);

  const mirrors = path.join(home, 'mirrors');
  const mirror = path.join(mirrors, readdirSync(mirrors)[0] ?? '');
  expect(git(mirror, 'log', '--format=%an: %s', 'leo/1-fix-sum', '--not', 'refs/leo/base/1')).toBe(
    'Leo: Fix sum, round 2\nLeo: Fix sum, round 1',
  );
  expect(git(toy, 'log', '--all', '--format=%s')).toBe('Start');
  expect(git(toy, 'status', '--short')).toBe('');
});

test('each build of a job shows what it changed', async ({ home, leo, ownersPage: page }) => {
  await runLeo(home, ['token'], 'sk-ant-oat01-fake\n');
  const { command } = prepare(home, '# Fix sum\n\n- sum(1, 2) is 3\n');
  await runLeo(home, command);
  await page.goto(new URL('/jobs/1', leo.link).href);

  // The first one is open while the job goes on. Its lint fails, and the second puts that right.
  const expectChange = async (round: number, before: string, after: string) => {
    const { run, header } = runOf(page, `Build round ${round} Done`);
    await header.click({ timeout: 25_000 });
    await expect(header).toContainText('1 file, +1 −1');
    await run.getByRole('button', { name: 'sum.js' }).click();
    const rows = run.getByRole('region', { name: 'sum.js' }).getByRole('row');
    const sum = 'export const sum = (a, b) =>';
    await expect(rows).toHaveText([`- 1${sum} ${before}`, `+ 1${sum} ${after}`]);
  };
  await expectChange(1, 'a - b;', 'a + b');
  await expectChange(2, 'a + b', 'a + b;');
  await expectAccessible(page);
});

test('an agent goes on with its session after Leo was stopped', async ({ home, leo, page }) => {
  const isAtWork = await startLongJob(home);
  await leo.stop();
  await expect.poll(isAtWork).toBe(false);

  const next = await serveLeo(home, ['--port', '0'], leoEnv);
  await page.goto(next.link);
  await page.goto(new URL('/jobs/1', next.link).href);
  await expect(status(page, 'Done')).toBeVisible({ timeout: 20_000 });
  // Only the session that had begun knows its task.
  await expectSpec(page, 'After a break, make sum add.');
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
    const { lines } = runOf(page, 'Spec Question');
    await expect(lines.first()).toContainText('What should sum take?');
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
  await expect(activityOf(page)).toContainText('You: Text too');
  await expectSpec(page, 'It takes: Text too.');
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
  const lines = activityOf(page).getByRole('listitem').getByRole('listitem');
  const asked = lines.filter({ hasText: 'Run this command?' });
  await expect(asked).toHaveCount(2);

  await runLeo(home, command);
  await page.goto(new URL('/jobs/2', leo.link).href);
  await expect(status(page, 'Done')).toBeVisible({ timeout: 20_000 });
  await expect(asked).toHaveCount(0);
  const built = runOf(page, 'Build round 1 Done');
  await built.header.click();
  await expect(built.run.getByRole('button', { name: 'NOTES.md' })).toBeVisible();
});

test('a job survives a Leo that was killed, and its agent does not', async ({
  home,
  leo,
  page,
}) => {
  await startLongJob(home);
  await leo.kill();
  // One that is still at work, whatever became of the other.
  const labels = ['--label', `leo.home=${home}`, '--label', 'leo.job=1'];
  const agent = docker('run', '--detach', ...labels, 'leo-agent', 'sleep', '300').slice(0, 12);
  expect(containersOf(home)).toContain(agent);

  const next = await serveLeo(home, ['--port', '0'], leoEnv);
  expect(containersOf(home)).not.toContain(agent);
  await page.goto(next.link);
  await page.goto(new URL('/jobs/1', next.link).href);
  await expect(status(page, 'Done')).toBeVisible({ timeout: 20_000 });
  await expectSpec(page, 'After a break, make sum add.');
  await expect.poll(() => volumesOf(home)).toEqual([]);
  expect(networksOf(home)).toHaveLength(1);
  await next.stop();
  expect(networksOf(home)).toEqual([]);
});

test.describe('without Docker', () => {
  test.use({ leoEnv: hostEnv, leoArgs: ['--no-docker'] });

  test('a job runs on this computer', async ({ home, leo, ownersPage: page }) => {
    await runLeo(home, ['token'], 'sk-ant-oat01-fake\n');
    await runLeo(home, prepare(home, '# Fix sum\n\n- sum(1, 2) is 3\n').command);
    await page.goto(new URL('/jobs/1', leo.link).href);
    await expect(status(page, 'Done')).toBeVisible({ timeout: 20_000 });
    expect(volumesOf(home)).toEqual([]);
  });
});

test('a job goes on only where it was started', async ({ home, leo }) => {
  await startLongJob(home);
  await leo.stop();
  await expect(serveLeo(home, ['--port', '0', '--no-docker'], hostEnv)).rejects.toThrow(
    'Job 1 was started in Docker. Finish or stop it without --no-docker first.',
  );
  await (await serveLeo(home, ['--port', '0'], leoEnv)).stop();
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
