import { describe, expect, it } from 'vitest';

import { ASK } from './engineFixture';
import type { JobEvent } from './jobEvent';
import { applyEvent, jobState } from './jobState';
import {
  BETWEEN,
  end,
  enter,
  FRESH,
  IN_STEP,
  on,
  OUT_OF_ROUNDS,
  PAUSED,
  started,
  STATES,
  TEMPLATE,
  waits,
} from './jobStateFixture';

const EVENTS = {
  started: started(),
  step_started: enter('build'),
  step_queued: on({ type: 'step_queued', step: 'build' }),
  slot_taken: on({ type: 'slot_taken', step: 'build' }),
  step_event: on({ type: 'step_event', step: 'build', event: { type: 'output', text: 'hm' } }),
  step_ended: end('build', 'ok'),
  message: on({ type: 'message', text: 'Keep it small' }),
  step_restarted: on({ type: 'step_restarted', step: 'build' }),
  'waiting: human': waits('build', 'human'),
  'waiting: round_limit': waits('build', 'round_limit'),
  paused: on({ type: 'paused', reason: 'owner' }),
  answered: on({ type: 'answered', answer: { choice: 'yes' } }),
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
    message: 'running',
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
  'waiting in a step': { answered: 'running', stopped: 'stopped' },
  'waiting for a round': { answered: 'running', stopped: 'stopped' },
  paused: { message: 'paused', resumed: 'running', stopped: 'stopped' },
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

const ANSWERED = { ask: ASK, answer: { choice: 'yes' } };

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
      options: {},
      status: 'running',
      reason: null,
      ask: null,
      answer: null,
      answers: [],
      messages: [],
      allowed: {},
      currentStep: null,
      queued: false,
      session: null,
      outcome: null,
      approval: null,
      note: null,
      results: {},
      checks: [],
      commit: null,
      rounds: {},
    });
  });

  it('keeps what each step ended with the last time', () => {
    const noted = { ...end('build', 'ok'), note: 'Added a' };
    const back = [end('checks', 'fail'), enter('build'), end('build', 'ok')];
    const { results } = jobState([...IN_STEP, noted, enter('checks')]);
    expect(results).toEqual({ build: { outcome: 'ok', note: 'Added a' } });
    expect(jobState([...IN_STEP, noted, enter('checks'), ...back]).results).toEqual({
      build: { outcome: 'ok', note: null },
      checks: { outcome: 'fail', note: null },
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

  it('has what it asks until the owner answers', () => {
    const waiting = jobState(STATES['waiting in a step']);
    expect(waiting).toMatchObject({ ask: ASK, answers: [] });
    expect(applyEvent(waiting, EVENTS.answered)).toMatchObject({
      ask: null,
      answer: ANSWERED,
      answers: [ANSWERED],
    });
    expect(applyEvent(waiting, EVENTS.stopped).ask).toBeNull();
  });

  it('keeps the session of a step until the next step starts', () => {
    const begun = on({ type: 'step_event', step: 'build', event: { type: 'session', id: 'abc' } });
    const events = [...IN_STEP, begun, EVENTS['waiting: human'], EVENTS.answered];
    expect(jobState(events).session).toBe('abc');
    expect(jobState([...events, end('build', 'ok'), enter('checks')]).session).toBeNull();
  });

  it('has an answer until the step’s session has heard it', () => {
    const spoke = on({ type: 'step_event', step: 'build', event: { type: 'session', id: 'abc' } });
    const restarted = [...STATES['waiting in a step'], EVENTS.answered, EVENTS.step_restarted];
    expect(jobState(restarted).answer).toEqual(ANSWERED);
    expect(jobState([...restarted, spoke])).toMatchObject({ answer: null, answers: [ANSWERED] });
  });

  it('keeps every answer', () => {
    const more = [waits('build', 'human'), on({ type: 'answered', answer: { text: 'All' } })];
    const events = [...STATES['waiting in a step'], EVENTS.answered, ...more];
    const answers = [ANSWERED, { ask: ASK, answer: { text: 'All' } }];
    expect(jobState(events).answers).toEqual(answers);
    expect(jobState([...events, EVENTS.step_restarted]).answers).toEqual(answers);
    const next = [end('build', 'ok'), enter('checks')];
    expect(jobState([...events, ...next]).answers).toEqual(answers);
  });

  it('keeps what the owner allowed until the next step starts', () => {
    const ask = { ...ASK, kind: 'permission' } as const;
    const waiting = on({ type: 'waiting', step: 'build', reason: 'human', ask });
    const events = [...IN_STEP, waiting, EVENTS.answered];
    expect(jobState(events).answers).toEqual([{ ...ANSWERED, ask }]);
    const next = [end('build', 'ok'), enter('checks')];
    expect(jobState([...events, ...next]).answers).toEqual([]);
  });

  it('forgets the owner’s answer about a round once the round starts', () => {
    const granted = [...STATES['waiting for a round'], EVENTS.answered];
    expect(jobState(granted).answer).toEqual(ANSWERED);
    expect(jobState([...granted, enter('build')])).toMatchObject({
      answer: null,
      rounds: { build: 3 },
    });
  });

  it('gives the same state every time', () => {
    expect(jobState(OUT_OF_ROUNDS)).toEqual(jobState(structuredClone(OUT_OF_ROUNDS)));
  });
});
