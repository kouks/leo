import { expect, it } from 'vitest';

import { ASK } from './engineFixture';
import type { JobEvent } from './jobEvent';
import { enter, on } from './jobStateFixture';
import { timeAtWork } from './timeAtWork';

/** The events of a job, each so many minutes after the one before. */
const logOf = (...events: readonly (readonly [minutes: number, event: JobEvent])[]) => {
  let at = 0;
  return events.map(([minutes, event], index) => {
    at += minutes * 60_000;
    return { ...event, seq: index + 1, at: new Date(at).toISOString() };
  });
};

const says = on({ type: 'step_event', step: 'build', event: { type: 'output', text: 'hm' } });

it('leaves out the time a step waits, for the owner or for a slot, or is paused', () => {
  const events = logOf(
    [0, enter('spec')],
    [100, enter('build')],
    [1, on({ type: 'waiting', step: 'build', reason: 'human', ask: ASK })],
    [100, on({ type: 'answered', answer: { choice: 'yes' } })],
    [2, on({ type: 'step_queued', step: 'build' })],
    [100, on({ type: 'slot_taken', step: 'build' })],
    [1, on({ type: 'message', text: 'Smaller' })],
    [3, says],
    [5, on({ type: 'paused', reason: 'owner' })],
    [100, on({ type: 'resumed' })],
    [6, says],
    // Leo was off for a while, and when it stopped is not known.
    [100, on({ type: 'step_restarted', step: 'build' })],
    [8, says],
  );
  expect(timeAtWork(events)).toBe((1 + 2 + 4 + 5 + 6 + 8) * 60_000);
});
