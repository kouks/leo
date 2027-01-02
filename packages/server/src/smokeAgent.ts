/**
 * `pnpm smoke:agent`: gives the real build step a small bug to fix in a temporary repository, in the
 * job's own volumes and container, and prints the job's events and its change. It uses the owner's
 * Claude subscription, so CI does not run it.
 */
import { rmSync } from 'node:fs';

import { all, setup } from '@leo/core/engineFixture';
import type { Template } from '@leo/core/template';
import { createAgentExecutor } from '@leo/runner/agentExecutor';
import { docker } from '@leo/runner/docker/docker';
import { HOME_LABEL } from '@leo/runner/docker/labels';

import { commit, makeRepository } from './git/gitFixture';
import { createJobClones } from './git/jobClones';
import { leoHome } from './leo';
import { readToken } from './work/claudeToken';
import { jobPlace } from './work/jobPlace';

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

const { folder, dataDir, repository } = makeRepository();
commit(repository, { 'add.js': 'export const add = (a, b) => a - b;\n' });
const source = { jobId: '1', name: 'Fix add', repository, inputs: { 'SPEC.md': BUG } };

const leo = setup();
const { files, makeReady, leave } = jobPlace(dataDir, true);
await makeReady(leo.log);
const clones = createJobClones(dataDir, files);
const agent = createAgentExecutor({
  env: process.env,
  readToken: () => readToken(leoHome()),
  workspaceOf: () => clones.open(source),
});
const engine = leo.engine(all(agent.run));
engine.startJob(TEMPLATE, {});
await engine.idle();

for (const { type, ...event } of leo.log.eventsOf('1').slice(1)) console.log(type, event);
const last = await clones.collect(source, null);
console.log(JSON.stringify(await clones.diff(source, { from: null, to: last.commit }), null, 2));
await leave();
const volumes = await docker(
  'volume',
  'ls',
  '--quiet',
  '--filter',
  `label=${HOME_LABEL}=${dataDir}`,
);
await docker('volume', 'rm', ...volumes.split('\n'));
rmSync(folder, { recursive: true });
