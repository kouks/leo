import { ASK } from './engineFixture';
import type { JobTemplate } from './job';
import type { JobEvent } from './jobEvent';

/** What the tests of a job's state share. */

type Change = JobEvent extends infer E ? (E extends JobEvent ? Omit<E, 'jobId'> : never) : never;

export const on = (change: Change): JobEvent => ({ jobId: 'one', ...change });

const stepsOf = (wiring: Readonly<Record<string, JobTemplate['steps'][string]['next']>>) =>
  Object.fromEntries(
    Object.entries(wiring).map(([key, next]) => {
      const definition = { id: key, name: key, type: 'human', outcomes: [], prompt: '?' } as const;
      return [key, { use: { id: key, revision: 1, definition }, next }];
    }),
  );

/** build → checks → done, where failing checks send the job back to build. */
export const TEMPLATE: JobTemplate = {
  name: 'loop',
  title: 'Loop',
  inputs: {},
  limits: { max_rounds: 2, step_timeout_min: 30 },
  steps: stepsOf({ build: { ok: 'checks' }, checks: { pass: 'done', fail: 'build', odd: 'gone' } }),
};

export const started = (template = TEMPLATE) => on({ type: 'started', template, inputs: {} });
export const enter = (step: string) => on({ type: 'step_started', step });
export const end = (step: string, outcome: string) => on({ type: 'step_ended', step, outcome });
export const waits = (step: string, reason: 'human' | 'round_limit') =>
  on({ type: 'waiting', step, reason, ask: ASK });

export const FRESH = [started()];
export const IN_STEP = [...FRESH, enter('build')];
export const BETWEEN = [...IN_STEP, end('build', 'ok')];
export const PAUSED = [
  ...IN_STEP,
  on({ type: 'paused', reason: 'usage_limit', until: '2026-01-05T14:10:00.000Z' }),
];
export const ONE_ROUND = [
  enter('build'),
  end('build', 'ok'),
  enter('checks'),
  end('checks', 'fail'),
];
export const OUT_OF_ROUNDS = [...FRESH, ...ONE_ROUND, ...ONE_ROUND];

export const STATES = {
  fresh: FRESH,
  'in a step': IN_STEP,
  queued: [...IN_STEP, on({ type: 'step_queued', step: 'build' })],
  'between steps': BETWEEN,
  'waiting in a step': [...IN_STEP, waits('build', 'human')],
  'waiting for a round': [...OUT_OF_ROUNDS, waits('build', 'round_limit')],
  paused: PAUSED,
  stopped: [...IN_STEP, on({ type: 'stopped' })],
  failed: [...IN_STEP, on({ type: 'failed', reason: 'boom' })],
  done: [...BETWEEN, enter('checks'), end('checks', 'pass'), on({ type: 'done' })],
};
