import { execFileSync } from 'node:child_process';
import { existsSync, writeFileSync } from 'node:fs';
import path from 'node:path';

import { expect, type Page } from '@playwright/test';

import { runLeo } from './leoProcess';
import { makeToyRepository } from './toyRepository';

/** What the tests with real jobs share. */

const OWNERS_SECRET = 'nobody may see this';

/** Everything here is real but Claude: the containers, the clone, git, npm and the Agent SDK. */
export const leoEnv = { LEO_AGENT_IMAGE: 'leo-agent-fake', OWNERS_SECRET };

/** The same for a Leo without Docker. */
export const hostEnv = {
  LEO_CLAUDE_PATH: path.join(import.meta.dirname, 'fakeClaude.ts'),
  OWNERS_SECRET,
};

/** Makes the toy repository and a task for it, and returns the command that starts the job. */
export const prepare = (home: string, task: string) => {
  const folder = path.dirname(home);
  const toy = path.join(folder, 'toy');
  makeToyRepository(toy);
  const file = path.join(folder, 'task.md');
  writeFileSync(file, task);
  return { toy, command: ['start', 'implement-feature', '--repo', toy, '--task', file] };
};

export const status = (page: Page, name: string) =>
  page.getByRole('main').locator('header').getByText(name, { exact: true });

/** Posts to the API as the web does. */
export const poster = (page: Page, link: string) => {
  const { origin } = new URL(link);
  return (target: string, data?: object) =>
    page.request.post(origin + target, { headers: { origin }, ...(data && { data }) });
};

/** Asks the API as the web does. */
export const getter = (page: Page, link: string) => {
  const { origin } = new URL(link);
  return async <T>(target: string) => (await (await page.request.get(origin + target)).json()) as T;
};

/** Whether a container of the Leo on this data folder is there, running or not. */
export const hasContainer = (home: string): boolean => {
  const args = ['ps', '--all', '--quiet', '--filter', `label=leo.home=${home}`];
  return execFileSync('docker', args, { encoding: 'utf8' }) !== '';
};

/** Starts a job whose first agent leaves `mark`. Returns a way to tell whether it still runs. */
export const startJobWith = async (home: string, task: string, markName: string) => {
  await runLeo(home, ['token'], 'sk-ant-oat01-fake\n');
  const started = await runLeo(home, prepare(home, `# Fix sum\n\n${task}\n`).command);
  expect(started).toMatchObject({ code: 0, complaints: '' });
  const mark = path.join(home, 'jobs', '1', 'home', markName);
  await expect.poll(() => existsSync(mark), { timeout: 20_000 }).toBe(true);
  return () => hasContainer(home);
};

/** Its first agent never ends. */
export const startLongJob = (home: string) => startJobWith(home, 'Take long.', 'started');
