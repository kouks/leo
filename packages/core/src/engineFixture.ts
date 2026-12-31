import { readFileSync } from 'node:fs';
import path from 'node:path';

import { openDatabase } from './database';
import { createEngine, type EngineOptions } from './engine';
import { createEventLog } from './eventLog';
import type { Executors, StepExecutor } from './executor';
import { jobState } from './jobState';
import { loadTemplate } from './loadTemplate';
import { createStepLibrary, seedSteps } from './stepLibrary';

/** What the engine's tests share. */

const ROOT = path.join(import.meta.dirname, '../../..');
export const TEMPLATE = loadTemplate(
  readFileSync(path.join(ROOT, 'templates/implement-feature.yaml'), 'utf8'),
);
export const INPUTS = { ticket: [{ ref: 'LIN-482', title: 'CSV export' }] };

/** A database with the built-in steps. Each engine made on it is a new run of Leo. */
export const setup = () => {
  const db = openDatabase(':memory:');
  const log = createEventLog(db, () => new Date(0));
  const library = createStepLibrary(db);
  seedSteps(library, path.join(ROOT, 'steps'));
  let jobs = 0;
  return {
    log,
    library,
    engine: (executors: Executors, options: Pick<EngineOptions, 'agentSlots'> = {}) =>
      createEngine({
        log,
        steps: library,
        executors,
        newId: () => `job-${++jobs}`,
        ...options,
      }),
    job: (id = 'job-1') => jobState(log.eventsOf(id)),
    /** The steps the job entered, in order, and what it came to. */
    path: (id = 'job-1') => [
      ...log.eventsOf(id).flatMap((event) => (event.type === 'step_started' ? [event.step] : [])),
      jobState(log.eventsOf(id)).status,
    ],
  };
};

/** One executor for every type of step. */
export const all = (run: StepExecutor['run']): Executors => {
  const executor = { run };
  return { agent: executor, script: executor, gate: executor, action: executor, human: executor };
};
