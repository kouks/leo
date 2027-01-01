import { createEngine } from '@leo/core/engine';
import { fakeExecutors } from '@leo/core/fakeExecutors';
import { FAKE_SCENARIOS } from '@leo/core/fakeScenarios';
import { jobState } from '@leo/core/jobState';

import { openLeo, readTemplate } from './leo';
import type { Output } from './output';
import type { RunArgs } from './runArgs';
import { transitionLine } from './transitionLine';

/** Finishes the jobs that were running when Leo last stopped, and runs a new one beside them. */
export const run = async (args: RunArgs, { print }: Output): Promise<number> => {
  const { template, scenario, db: file } = args;
  const { db, log, steps } = openLeo(file);
  log.subscribe((event) => {
    const line = transitionLine(event, jobState(log.eventsOf(event.jobId)));
    if (line !== null) print(line);
  });
  const engine = createEngine({ log, steps, executors: fakeExecutors(FAKE_SCENARIOS[scenario]) });
  engine.carryOn();
  // The fake steps read no inputs, so the job starts without any.
  engine.startJob(readTemplate(template), {});
  await engine.idle();
  db.close();
  return 0;
};
