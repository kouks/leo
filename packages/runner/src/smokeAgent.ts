/**
 * `pnpm smoke:agent`: gives the real build step a small bug to fix in a temporary repository, and
 * prints the job's events. It uses the owner's Claude subscription, so CI does not run it.
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import path from 'node:path';

import { all, setup } from '@leo/core/engineFixture';
import type { Template } from '@leo/core/template';

import { createAgentExecutor } from './agentExecutor';

const TEMPLATE: Template = {
  name: 'smoke',
  title: 'Smoke test',
  inputs: {},
  steps: { build: { use: { id: 'build', tag: 'latest' }, next: { ok: 'done' } } },
  limits: { max_rounds: 1, step_timeout_min: 5 },
};
const BUG = { ref: 'BUG-1', title: 'add(1, 2) in add.js returns -1. Fix it and commit the fix' };

const folder = mkdtempSync(path.join(tmpdir(), 'leo-smoke-'));
const workspace = { dir: path.join(folder, 'work'), home: path.join(folder, 'home') };
mkdirSync(workspace.dir);
mkdirSync(workspace.home);
const git = (...args: readonly string[]) =>
  execFileSync('git', args, { cwd: workspace.dir, encoding: 'utf8' });
git('init', '--quiet');
git('config', 'user.name', 'Leo');
git('config', 'user.email', 'leo@localhost');
writeFileSync(path.join(workspace.dir, 'add.js'), 'export const add = (a, b) => a - b;\n');
git('add', '.');
git('commit', '--quiet', '--message', 'start');

const leoHome = process.env['LEO_HOME'] ?? path.join(homedir(), '.leo');
const token = readFileSync(path.join(leoHome, 'claude-token'), 'utf8').trim();
const agent = createAgentExecutor({ env: process.env, token, workspaceOf: () => workspace });

const leo = setup();
const engine = leo.engine(all(agent.run));
engine.startJob(TEMPLATE, { task: [BUG] });
await engine.idle();

for (const { type, ...event } of leo.log.eventsOf('1').slice(1)) console.log(type, event);
console.log(git('log', '--patch', '--format=%h %an: %s', '-1'));
console.log(`Left in ${folder}`);
