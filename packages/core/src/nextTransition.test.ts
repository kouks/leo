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

  describe('with a step whose result the owner approves', () => {
    const begun = on({
      type: 'started',
      template: TEMPLATE,
      inputs: {},
      options: { approve: ['build'] },
    });
    const made = [begun, enter('build'), end('build', 'ok')];
    const asked = next(...made) ?? begun;
    const says = (choice: string, note?: string) =>
      on({ type: 'answered', answer: { choice, ...(note !== undefined && { note }) } });

    it('waits for them before it goes on', () => {
      expect(asked).toEqual(
        on({
          type: 'waiting',
          step: 'build',
          reason: 'approval',
          ask: {
            kind: 'plan',
            prompt: 'Approve the build?',
            choices: [
              { id: 'approve', label: 'Approve' },
              { id: 'changes', label: 'Send back to build', needsNote: true },
            ],
          },
        }),
      );
      expect(next(...made, asked, says('approve'))).toEqual(enter('checks'));
    });

    it('does not take what they chose during the step for it', () => {
      const during = [begun, enter('build'), waits('build', 'human'), says('approve')];
      expect(next(...during, end('build', 'ok'))).toEqual(asked);
    });

    it('does the step again when they send it back, and asks again', () => {
      const back = [...made, asked, says('changes', 'Less')];
      expect(next(...back)).toEqual(enter('build'));
      expect(next(...back, enter('build'), end('build', 'ok'))).toEqual(asked);
    });

    it('asks for one more round when it has none left, and still does the step again', () => {
      const again = [asked, says('changes', 'Less'), enter('build'), end('build', 'ok')];
      const spent = [...made, ...again, asked, says('changes', 'Less')];
      const limit = next(...spent);
      expect(limit).toMatchObject({ type: 'waiting', step: 'build', reason: 'round_limit' });
      expect(next(...spent, limit ?? begun, says('another'))).toEqual(enter('build'));
    });

    it('takes no approval for one more round of the next step', () => {
      const failed = [enter('checks'), end('checks', 'fail')];
      const round = [enter('build'), end('build', 'ok'), asked, says('approve')];
      const spent = [begun, ...round, ...failed, ...round, ...failed];
      expect(next(...spent)).toMatchObject({ step: 'build', reason: 'round_limit' });
      const third = [...spent, waits('build', 'round_limit'), says('another'), ...round];
      expect(next(...third)).toMatchObject({ step: 'checks', reason: 'round_limit' });
    });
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
