import { writeFileSync } from 'node:fs';
import path from 'node:path';

import { expect, type Page } from '@playwright/test';

import { containersOf, docker, volumesOf } from './docker';
import { runLeo } from './leoProcess';
import { makeToyRepository } from './toyRepository';

/** What the tests with real jobs share. */

const OWNERS_SECRET = 'nobody may see this';

/** Everything here is real but Claude: the containers, the clone, git, npm and the Agent SDK. */
export const leoEnv = { LEO_AGENT_IMAGE: 'leo-agent-fake', OWNERS_SECRET };

/** Stand-ins for all that the integrations reach: GitHub's CLI, Linear and Notion. */
export const servicesEnv = {
  PATH: `${path.join(import.meta.dirname, 'bin')}:${process.env['PATH'] ?? ''}`,
  NODE_OPTIONS: `--import=${path.join(import.meta.dirname, 'fakeServices.ts')}`,
};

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

/** Changes what the API has as the web does. */
export const patcher = (page: Page, link: string) => {
  const { origin } = new URL(link);
  return (target: string, data: object) =>
    page.request.patch(origin + target, { headers: { origin }, data });
};

/** Asks the API as the web does. */
export const getter = (page: Page, link: string) => {
  const { origin } = new URL(link);
  return async <T>(target: string) => (await (await page.request.get(origin + target)).json()) as T;
};

/** Whether an agent has left a file of this name beside its sessions. */
const hasMark = (home: string, name: string): boolean => {
  const sessions = volumesOf(home).find((volume) => volume.endsWith('-1-claude'));
  if (sessions === undefined) return false;
  const mount = ['--mount', `type=volume,source=${sessions},target=/claude`];
  return docker('run', '--rm', ...mount, 'leo-agent', 'ls', '/claude')
    .split('\n')
    .includes(name);
};

/** Starts a job whose first agent leaves `mark`. Returns a way to tell whether it still runs. */
export const startJobWith = async (home: string, task: string, markName: string) => {
  await runLeo(home, ['token'], 'sk-ant-oat01-fake\n');
  const started = await runLeo(home, prepare(home, `# Fix sum\n\n${task}\n`).command);
  expect(started).toMatchObject({ code: 0, complaints: '' });
  await expect.poll(() => hasMark(home, markName), { timeout: 20_000 }).toBe(true);
  return () => containersOf(home).length > 0;
};

/** Its first agent never ends. */
export const startLongJob = (home: string) => startJobWith(home, 'Take long.', 'started');
