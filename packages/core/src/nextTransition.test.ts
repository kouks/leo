import { describe, expect, it } from 'vitest';

import type { JobEvent } from './jobEvent';
import { jobState } from './jobState';
import {
  BETWEEN,
  end,
  enter,
  FRESH,
  on,
  ONE_ROUND,
  OUT_OF_ROUNDS,
  started,
  STATES,
  TEMPLATE,
  waits,
} from './jobStateFixture';
import { nextTransition } from './nextTransition';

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
    expect(next(...OUT_OF_ROUNDS)).toMatchObject({
      type: 'waiting',
      step: 'build',
      reason: 'round_limit',
      ask: { prompt: 'build has had its 2 rounds. Give it another?' },
    });
  });

  it('gives the step one more round when the owner says so, and then asks again', () => {
    const answered = on({ type: 'answered', answer: { choice: 'another' } });
    const granted = [...OUT_OF_ROUNDS, waits('build', 'round_limit'), answered];
    expect(next(...granted)).toEqual(enter('build'));
    const spent = [enter('build'), end('build', 'ok')];
    // Checks has had its rounds too.
    expect(next(...granted, ...spent)).toMatchObject({ type: 'waiting', step: 'checks' });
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
