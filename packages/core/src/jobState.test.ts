import { describe, expect, it } from 'vitest';

import type { JobTemplate } from './job';
import type { JobEvent } from './jobEvent';
import { applyEvent, jobState, nextTransition } from './jobState';

type Change = JobEvent extends infer E ? (E extends JobEvent ? Omit<E, 'jobId'> : never) : never;

const on = (change: Change): JobEvent => ({ jobId: 'one', ...change });

const stepsOf = (wiring: Readonly<Record<string, JobTemplate['steps'][string]['next']>>) =>
  Object.fromEntries(
    Object.entries(wiring).map(([key, next]) => {
      const definition = { id: key, name: key, type: 'human', outcomes: [], prompt: '?' } as const;
      return [key, { use: { id: key, revision: 1, definition }, next }];
    }),
  );

/** build → checks → done, where failing checks send the job back to build. */
const TEMPLATE: JobTemplate = {
  name: 'loop',
  title: 'Loop',
  inputs: {},
  limits: { max_rounds: 2, step_timeout_min: 30 },
  steps: stepsOf({ build: { ok: 'checks' }, checks: { pass: 'done', fail: 'build', odd: 'gone' } }),
};

const started = (template = TEMPLATE) => on({ type: 'started', template, inputs: {} });
const enter = (step: string) => on({ type: 'step_started', step });
const end = (step: string, outcome: string) => on({ type: 'step_ended', step, outcome });
const waits = (step: string, reason: 'human' | 'round_limit') =>
  on({ type: 'waiting', step, reason });

const FRESH = [started()];
const IN_STEP = [...FRESH, enter('build')];
const BETWEEN = [...IN_STEP, end('build', 'ok')];
const PAUSED = [...IN_STEP, on({ type: 'paused', reason: 'usage_limit' })];
const ONE_ROUND = [enter('build'), end('build', 'ok'), enter('checks'), end('checks', 'fail')];
const OUT_OF_ROUNDS = [...FRESH, ...ONE_ROUND, ...ONE_ROUND];

const STATES = {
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

const EVENTS = {
  started: started(),
  step_started: enter('build'),
  step_queued: on({ type: 'step_queued', step: 'build' }),
  slot_taken: on({ type: 'slot_taken', step: 'build' }),
  step_event: on({ type: 'step_event', step: 'build', event: { type: 'output', text: 'hm' } }),
  step_ended: end('build', 'ok'),
  step_restarted: on({ type: 'step_restarted', step: 'build' }),
  'waiting: human': waits('build', 'human'),
  'waiting: round_limit': waits('build', 'round_limit'),
  paused: on({ type: 'paused', reason: 'owner' }),
  resumed: on({ type: 'resumed' }),
  stopped: on({ type: 'stopped' }),
  failed: on({ type: 'failed', reason: 'boom' }),
  done: on({ type: 'done' }),
};

/** The status after each event that is legal in a state. Every other pair must be refused. */
const LEGAL: Readonly<Record<keyof typeof STATES, Partial<Record<keyof typeof EVENTS, string>>>> = {
  fresh: { step_started: 'running', paused: 'paused', stopped: 'stopped', failed: 'failed' },
  queued: { slot_taken: 'running', paused: 'paused', stopped: 'stopped', failed: 'failed' },
  'in a step': {
    step_queued: 'running',
    step_restarted: 'running',
    step_event: 'running',
    step_ended: 'running',
    'waiting: human': 'waiting',
    paused: 'paused',
    stopped: 'stopped',
    failed: 'failed',
  },
  'between steps': {
    step_started: 'running',
    'waiting: round_limit': 'waiting',
    paused: 'paused',
    stopped: 'stopped',
    failed: 'failed',
    done: 'done',
  },
  'waiting in a step': { resumed: 'running', stopped: 'stopped' },
  'waiting for a round': { resumed: 'running', stopped: 'stopped' },
  paused: { resumed: 'running', stopped: 'stopped' },
  stopped: {},
  failed: {},
  done: {},
};

const PAIRS = (Object.keys(STATES) as (keyof typeof STATES)[]).flatMap((state) =>
  (Object.keys(EVENTS) as (keyof typeof EVENTS)[]).map((event) => ({
    state,
    event,
    status: LEGAL[state][event],
  })),
);

describe('applyEvent', () => {
  it.each(PAIRS.filter(({ status }) => status !== undefined))(
    'takes $event when $state, and is then $status',
    ({ state, event, status }) => {
      expect(applyEvent(jobState(STATES[state]), EVENTS[event]).status).toBe(status);
    },
  );

  it.each(PAIRS.filter(({ status }) => status === undefined))(
    'refuses $event when $state',
    ({ state, event }) => {
      const job = jobState(STATES[state]);
      expect(() => applyEvent(job, EVENTS[event])).toThrow(`Job one is ${job.status}`);
    },
  );

  it.each([
    ['another step', end('checks', 'pass')],
    ['a wait in another step', waits('checks', 'human')],
    ['another job', { ...end('build', 'ok'), jobId: 'two' }],
  ])('refuses an event of %s', (_name, event) => {
    expect(() => applyEvent(jobState(IN_STEP), event)).toThrow('Job one is running');
  });

  it('refuses a step the template does not have', () => {
    expect(() => applyEvent(jobState(FRESH), enter('deploy'))).toThrow('"deploy"');
  });

  it('leaves the state it was given alone', () => {
    const job = jobState(IN_STEP);
    const copy = structuredClone(job);
    applyEvent(job, end('build', 'ok'));
    expect(job).toEqual(copy);
  });
});

describe('jobState', () => {
  it('starts with the template and inputs of the first event', () => {
    const inputs = { ticket: [{ ref: 'LIN-482', title: 'CSV export' }] };
    expect(jobState([on({ type: 'started', template: TEMPLATE, inputs })])).toEqual({
      id: 'one',
      template: TEMPLATE,
      inputs,
      status: 'running',
      reason: null,
      currentStep: null,
      queued: false,
      outcome: null,
      note: null,
      checks: [],
      commit: null,
      rounds: {},
    });
  });

  it('keeps the last commit until there is another', () => {
    const commitAfter = (...events: readonly JobEvent[]) => jobState(events).commit;
    const built = { ...end('build', 'ok'), commit: 'abc1' };
    expect(commitAfter(...IN_STEP)).toBeNull();
    expect(commitAfter(...IN_STEP, built)).toBe('abc1');
    expect(commitAfter(...IN_STEP, built, enter('checks'), end('checks', 'fail'))).toBe('abc1');
  });

  it('needs a started event', () => {
    expect(() => jobState([])).toThrow('no events');
    expect(() => jobState([enter('build')])).toThrow('Job one has not started');
  });

  it('counts one round per entry into a step', () => {
    expect(jobState(OUT_OF_ROUNDS)).toMatchObject({
      currentStep: 'checks',
      outcome: 'fail',
      rounds: { build: 2, checks: 2 },
    });
  });

  it('forgets the last outcome when the next step starts', () => {
    expect(jobState([...BETWEEN, enter('checks')])).toMatchObject({
      currentStep: 'checks',
      outcome: null,
    });
  });

  it('keeps a note until the next step ends', () => {
    const noted = on({ type: 'step_ended', step: 'build', outcome: 'ok', note: 'mind the gap' });
    const events = [...IN_STEP, noted, enter('checks')];
    expect(jobState(events).note).toBe('mind the gap');
    expect(jobState([...events, end('checks', 'pass')]).note).toBeNull();
  });

  it('keeps what commands found until the next step ends', () => {
    const checks = [{ name: 'Lint', exitCode: 1, durationMs: 5, output: 'no' }];
    const found = on({ type: 'step_ended', step: 'build', outcome: 'ok', checks });
    const events = [...IN_STEP, found, enter('checks')];
    expect(jobState(events).checks).toEqual(checks);
    expect(jobState([...events, end('checks', 'pass')]).checks).toEqual([]);
  });

  it.each([
    ['waiting in a step', 'human'],
    ['waiting for a round', 'round_limit'],
    ['paused', 'usage_limit'],
    ['failed', 'boom'],
    ['stopped', null],
  ] as const)('says why when %s', (state, reason) => {
    expect(jobState(STATES[state]).reason).toBe(reason);
  });

  it.each([
    ['takes a slot', [on({ type: 'slot_taken', step: 'build' })]],
    ['is paused', [on({ type: 'paused', reason: 'owner' }), on({ type: 'resumed' })]],
  ])('is no longer queued once it %s', (_name, events) => {
    expect(jobState(STATES.queued).queued).toBe(true);
    expect(jobState([...STATES.queued, ...events])).toEqual(jobState(IN_STEP));
  });

  it('carries on in the same step and round after a pause', () => {
    expect(jobState([...PAUSED, on({ type: 'resumed' })])).toEqual(jobState(IN_STEP));
  });

  it('gives the same state every time', () => {
    expect(jobState(OUT_OF_ROUNDS)).toEqual(jobState(structuredClone(OUT_OF_ROUNDS)));
  });
});

describe('nextTransition', () => {
  const next = (...events: JobEvent[]) => nextTransition(jobState(events));

  it('starts with the first step', () => {
    expect(next(...FRESH)).toEqual(enter('build'));
  });

  it('follows the outcome to the next step', () => {
    expect(next(...BETWEEN)).toEqual(enter('checks'));
  });

  it('sends the job back while the step has rounds left', () => {
    expect(next(...FRESH, ...ONE_ROUND)).toEqual(enter('build'));
  });

  it('waits for the owner when the step has none left', () => {
    expect(next(...OUT_OF_ROUNDS)).toEqual(waits('build', 'round_limit'));
  });

  it('ends the job at done', () => {
    expect(next(...BETWEEN, enter('checks'), end('checks', 'pass'))).toEqual(on({ type: 'done' }));
  });

  it.each([
    [
      'an outcome that is not wired',
      'flop',
      'Step "checks" ended with "flop", which leads nowhere',
    ],
    ['a target that is no step', 'odd', 'Step "gone" is not in the template'],
  ])('fails the job on %s', (_name, outcome, reason) => {
    expect(next(...BETWEEN, enter('checks'), end('checks', outcome))).toEqual(
      on({ type: 'failed', reason }),
    );
  });

  it('fails a job whose template has no steps', () => {
    expect(next(started({ ...TEMPLATE, steps: {} }))).toEqual(
      on({ type: 'failed', reason: 'The template has no steps' }),
    );
  });

  it.each([
    'in a step',
    'waiting in a step',
    'waiting for a round',
    'paused',
    'stopped',
    'failed',
    'done',
  ] as const)('has nothing to say when %s', (state) => {
    expect(next(...STATES[state])).toBeNull();
  });
});
