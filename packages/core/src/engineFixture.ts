import { readFileSync } from 'node:fs';
import path from 'node:path';

import type { Ask } from './ask';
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

export const ASK: Ask = {
  kind: 'question',
  prompt: 'All rows?',
  choices: [{ id: 'yes', label: 'Yes' }],
  takesText: true,
};

/** A database with the built-in steps. Each engine made on it is a new run of Leo. */
export const setup = (now = () => new Date(0)) => {
  const db = openDatabase(':memory:');
  const log = createEventLog(db, now);
  const library = createStepLibrary(db);
  seedSteps(library, path.join(ROOT, 'steps'));
  return {
    log,
    library,
    engine: (executors: Executors, options: Pick<EngineOptions, 'agentSlots'> = {}) =>
      createEngine({
        log,
        steps: library,
        executors,
        ...options,
      }),
    job: (id = '1') => jobState(log.eventsOf(id)),
    /** The steps the job entered, in order, and what it came to. */
    path: (id = '1') => [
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
