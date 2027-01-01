import { existsSync, readdirSync, writeFileSync } from 'node:fs';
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
  await expect(activity).toContainText('Build, round 2. From Checks: Lint failed');
  await expect(activity).toContainText('Review, round 1');
  await expect(activity).toContainText('Evaluate: skipped');
  const about = page.getByRole('complementary', { name: 'About the job' });
  await expect(about.getByRole('listitem')).toHaveText([/^task Fix sum$/, `${toy} toy`]);
  await expectAccessible(page);

  const diff = await page.request.get(`${origin}/api/jobs/1/diff`);
  expect(await diff.json()).toMatchObject({
    files: [{ path: 'sum.js', status: 'modified', added: 1, removed: 1 }],
    isCut: false,
  });

  const mirrors = path.join(home, 'mirrors');
  const mirror = path.join(mirrors, readdirSync(mirrors)[0] ?? '');
  expect(git(mirror, 'log', '--format=%an: %s', 'leo/1-fix-sum', '--not', 'refs/leo/base/1')).toBe(
    'Leo: Fix sum, round 2\nLeo: Fix sum, round 1',
  );
  expect(git(toy, 'log', '--all', '--format=%s')).toBe('Start');
  expect(git(toy, 'status', '--short')).toBe('');
});

test('a job carries on after Leo was stopped', async ({ home, leo, page }) => {
  await runLeo(home, ['token'], 'sk-ant-oat01-fake\n');
  const started = await runLeo(home, prepare(home, '# Fix sum\n\nTake long.\n').command);
  expect(started).toMatchObject({ code: 0, complaints: '' });
  const atWork = path.join(home, 'jobs', '1', 'home', 'started');
  await expect.poll(() => existsSync(atWork), { timeout: 20_000 }).toBe(true);
  await leo.stop();

  const next = await serveLeo(home, ['--port', '0'], leoEnv);
  await page.goto(next.link);
  await page.goto(new URL('/jobs/1', next.link).href);
  await expect(status(page, 'Done')).toBeVisible({ timeout: 20_000 });
  await next.stop();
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
