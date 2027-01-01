import { expect, it } from 'vitest';

import { type Control, controlProblems } from './controls';
import { INPUTS, setup, TEMPLATE } from './engineFixture';
import type { Job } from './job';

/** A job with an agent at work. */
const atWork = (): Job => {
  const { log, library, job } = setup();
  const steps = Object.fromEntries(
    Object.entries(TEMPLATE.steps).map(([key, { use, next }]) => [
      key,
      { use: library.resolveStep(use), next },
    ]),
  );
  log.append({
    jobId: '1',
    type: 'started',
    template: { ...TEMPLATE, steps },
    inputs: INPUTS,
  });
  log.append({ jobId: '1', type: 'step_started', step: 'spec' });
  return job();
};

const CASES: readonly (readonly [string, Partial<Job>, readonly Control[], string])[] = [
  ['in an agent step', {}, ['message', 'interrupt', 'pause', 'stop'], 'The job is not paused'],
  ['in a script', { currentStep: 'checks' }, ['pause', 'stop'], 'No agent is at work'],
  ['in the queue', { queued: true }, ['pause', 'stop'], 'No agent is at work'],
  ['between steps', { outcome: 'ok' }, ['pause', 'stop'], 'No agent is at work'],
  ['before its first step', { currentStep: null }, ['pause', 'stop'], 'No agent is at work'],
  ['waiting', { status: 'waiting' }, ['stop'], 'The job waits for your answer'],
  ['paused', { status: 'paused' }, ['message', 'resume', 'stop'], 'The job is paused'],
  ['done', { status: 'done' }, [], 'The job is over'],
  ['failed', { status: 'failed' }, [], 'The job is over'],
  ['stopped', { status: 'stopped' }, [], 'The job is over'],
];

it.each(CASES)(
  'a job %s takes what it can, and says why not',
  (...[, change, allowed, problem]) => {
    const problems = Object.entries(controlProblems({ ...atWork(), ...change }));
    expect(problems.filter(([, why]) => why === null).map(([control]) => control)).toEqual(allowed);
    expect(problems.map(([, why]) => why)).toContain(problem);
  },
);

it('a job that was paused in a script has nobody to talk to', () => {
  const job = { ...atWork(), status: 'paused', currentStep: 'checks' } as const;
  expect(controlProblems(job).message).toBe('No agent is at work');
});
