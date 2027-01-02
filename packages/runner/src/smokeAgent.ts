/**
 * `pnpm smoke:agent`: gives the real build step a small bug to fix in a temporary repository, in the
 * agent image, and prints the job's events. It uses the owner's Claude subscription, so CI does not run it.
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import path from 'node:path';

import { all, setup } from '@leo/core/engineFixture';
import type { Template } from '@leo/core/template';

import { createAgentExecutor } from './agentExecutor';
import { AGENT_IMAGE } from './docker/image';
import { checkDocker } from './docker/readyDocker';

const TEMPLATE: Template = {
  name: 'smoke',
  title: 'Smoke test',
  inputs: {},
  steps: { build: { use: { id: 'build', tag: 'latest' }, next: { ok: 'done' } } },
  limits: { max_rounds: 1, step_timeout_min: 5 },
};
/** Without the last sentence it asks to run a test that it wrote, and the step waits for an answer. */
const BUG =
  'add(1, 2) in add.js returns -1. It has to return 3. There are no tests, and none are wanted.\n';

const folder = mkdtempSync(path.join(tmpdir(), 'leo-smoke-'));
const [dir, home, inputs] = ['work', 'home', 'inputs'].map((name) => path.join(folder, name)) as [
  string,
  string,
  string,
];
for (const made of [dir, home, inputs]) mkdirSync(made);
writeFileSync(path.join(inputs, 'SPEC.md'), BUG);
const git = (...args: readonly string[]) =>
  execFileSync('git', args, { cwd: dir, encoding: 'utf8' });
git('init', '--quiet');
git('config', 'user.name', 'Leo');
git('config', 'user.email', 'leo@localhost');
writeFileSync(path.join(dir, 'add.js'), 'export const add = (a, b) => a - b;\n');
git('add', '.');
git('commit', '--quiet', '--message', 'start');
const mounts = Object.fromEntries([dir, home, inputs].map((made) => [made, made]));
const container = { image: AGENT_IMAGE, labels: {}, mounts };
const workspace = {
  dir,
  home,
  inputs,
  base: git('rev-parse', 'HEAD').trim(),
  containers: { agent: container, script: container },
};
await checkDocker(AGENT_IMAGE);

const leoHome = process.env['LEO_HOME'] ?? path.join(homedir(), '.leo');
const token = readFileSync(path.join(leoHome, 'claude-token'), 'utf8').trim();
const agent = createAgentExecutor({
  env: process.env,
  readToken: () => token,
  workspaceOf: () => Promise.resolve(workspace),
});

const leo = setup();
const engine = leo.engine(all(agent.run));
engine.startJob(TEMPLATE, {});
await engine.idle();

for (const { type, ...event } of leo.log.eventsOf('1').slice(1)) console.log(type, event);
console.log(git('log', '--patch', '--format=%h %an: %s', '-1'));
console.log(`Left in ${folder}`);
