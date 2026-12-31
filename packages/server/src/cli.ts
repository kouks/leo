import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

import { openDatabase } from '@leo/core/database';
import { createEngine } from '@leo/core/engine';
import { createEventLog } from '@leo/core/eventLog';
import { fakeExecutors } from '@leo/core/fakeExecutors';
import { FAKE_SCENARIOS } from '@leo/core/fakeScenarios';
import { jobState } from '@leo/core/jobState';
import { loadTemplate } from '@leo/core/loadTemplate';
import { createStepLibrary, seedSteps } from '@leo/core/stepLibrary';

import { readRunArgs, type RunArgs } from './runArgs';
import { transitionLine } from './transitionLine';

const ROOT = path.join(import.meta.dirname, '../../..');
const TEMPLATES = path.join(ROOT, 'templates');

export type Output = {
  readonly print: (line: string) => void;
  readonly complain: (line: string) => void;
};

/** Finishes the jobs that were running when Leo last stopped, and runs a new one beside them. */
const run = async ({ template, scenario, db: file }: RunArgs, print: Output['print']) => {
  const db = openDatabase(file);
  const log = createEventLog(db, () => new Date());
  const steps = createStepLibrary(db);
  seedSteps(steps, path.join(ROOT, 'steps'));
  log.subscribe((event) => {
    const line = transitionLine(event, jobState(log.eventsOf(event.jobId)));
    if (line !== null) print(line);
  });
  const engine = createEngine({ log, steps, executors: fakeExecutors(FAKE_SCENARIOS[scenario]) });
  engine.resume();
  // The fake steps read no inputs, so the job starts without any.
  engine.startJob(loadTemplate(readFileSync(path.join(TEMPLATES, `${template}.yaml`), 'utf8')), {});
  await engine.idle();
  db.close();
};

/** Runs one command and returns the process's exit code. */
export const cli = async (args: readonly string[], output: Output): Promise<number> => {
  const templates = readdirSync(TEMPLATES).map((file) => path.basename(file, '.yaml'));
  let runArgs: RunArgs;
  try {
    runArgs = readRunArgs(args, templates);
  } catch (error) {
    output.complain((error as Error).message);
    return 1;
  }
  await run(runArgs, output.print);
  return 0;
};
