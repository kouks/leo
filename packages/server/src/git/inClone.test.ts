import { rmSync } from 'node:fs';

import { all, INPUTS, setup, TEMPLATE } from '@leo/core/engineFixture';
import type { StepExecutor } from '@leo/core/executor';
import { afterEach, beforeEach, expect, it } from 'vitest';

import { commit, git, makeRepository } from './gitFixture';
import { inClone } from './inClone';
import { createJobClones } from './jobClones';

const ONE_STEP = {
  ...TEMPLATE,
  steps: { build: { use: { id: 'build', tag: 'latest' }, next: { ok: 'done' } } },
};

let acme: ReturnType<typeof makeRepository>;

beforeEach(() => {
  acme = makeRepository();
});

afterEach(() => {
  rmSync(acme.folder, { recursive: true });
});

/** Runs a job of one step, which commits a file, and returns its log. */
const runJob = async (repository: string) => {
  const clones = createJobClones(acme.dataDir);
  const build: StepExecutor = {
    async *run({ job }) {
      yield await Promise.resolve({ type: 'output' as const, text: 'Working' });
      commit(clones.folderOf(job.id).dir, { 'a.txt': 'a' });
      yield { type: 'ended', outcome: 'ok', note: 'Added a' };
    },
  };
  const leo = setup();
  const sourceOf = () => ({ jobId: '1', name: 'Add a', repository });
  const engine = leo.engine(all(inClone(build, clones, sourceOf).run));
  engine.startJob(ONE_STEP, INPUTS);
  await engine.idle();
  return { dir: clones.folderOf('1').dir, events: leo.log.eventsOf('1'), job: leo.job() };
};

it('gives a step the clone, and the log its last commit', async () => {
  const { dir, events } = await runJob(acme.repository);
  const last = git(dir, 'rev-parse', 'HEAD');
  expect(last).not.toBe(acme.first);
  expect(events.slice(2)).toMatchObject([
    { type: 'step_event', event: { text: 'Working' } },
    { type: 'step_ended', outcome: 'ok', note: 'Added a', commit: last },
    { type: 'done' },
  ]);
});

it('fails the job when there is nothing to clone', async () => {
  const { job } = await runJob(`${acme.repository}/gone`);
  expect(job.status).toBe('failed');
  expect(job.reason).toMatch(/^git fetch: .*gone' does not appear to be a git repository/);
});
