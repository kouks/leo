import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { invariant } from '@leo/core/assert';
import { openDatabase } from '@leo/core/database';
import { createEngine } from '@leo/core/engine';
import { createEventLog } from '@leo/core/eventLog';
import { fakeExecutors } from '@leo/core/fakeExecutors';
import { jobState } from '@leo/core/jobState';
import { expect, it, vi } from 'vitest';

import { createScriptExecutor } from './scriptExecutor';
import { contextAt, LEO_ENV } from './stepFixture';

it('leaves no process of a job behind that was stopped', async () => {
  const folder = mkdtempSync(path.join(tmpdir(), 'leo-stop-'));
  const { job, step } = await contextAt('checks');
  const { definition } = step;
  invariant(definition.type === 'script', 'Checks is not a script step');
  // One that runs in front, and one that it left behind.
  const run = 'sleep 300 & echo $! > behind; echo $$ > front; sleep 300';
  const commands = [{ name: 'Tests', run }];

  const log = createEventLog(openDatabase(':memory:'), () => new Date());
  const script = createScriptExecutor({
    env: LEO_ENV,
    workspaceOf: () =>
      Promise.resolve({ dir: folder, home: folder, inputs: '', files: [], base: '' }),
  });
  const revision = { ...step, definition: { ...definition, commands } };
  const engine = createEngine({
    log,
    executors: { ...fakeExecutors(), script },
    steps: { resolveStep: () => revision, saveStep: () => revision },
  });
  const steps = { checks: { use: { id: 'checks', tag: 'latest' }, next: { pass: 'done' } } };
  engine.startJob({ ...job.template, steps }, {});
  const front = path.join(folder, 'front');
  await vi.waitFor(() => expect(existsSync(front) && readFileSync(front, 'utf8')).toMatch(/\n/));
  const pids = ['front', 'behind'].map((name) =>
    Number(readFileSync(path.join(folder, name), 'utf8')),
  );
  for (const pid of pids) expect(process.kill(pid, 0)).toBe(true);

  engine.stop('1');
  await engine.idle();
  expect(jobState(log.eventsOf('1')).status).toBe('stopped');
  await vi.waitFor(() => {
    for (const pid of pids) expect(() => process.kill(pid, 0)).toThrow('ESRCH');
  });
  rmSync(folder, { recursive: true });
});
