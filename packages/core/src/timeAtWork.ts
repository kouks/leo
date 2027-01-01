import type { LoggedEvent } from './eventLog';

/** What a step is at work after. It is not while it waits for the owner or for a slot. */
const AT_WORK: ReadonlySet<LoggedEvent['type']> = new Set([
  'step_started',
  'slot_taken',
  'step_restarted',
  'step_event',
  'answered',
  'resumed',
]);

/**
 * How long the job's current step has been at work, in milliseconds, as far as its events tell.
 * When Leo stopped is not in the log, so the time from the last event before a restart is left out.
 */
export const timeAtWork = (events: readonly LoggedEvent[]): number => {
  const entered = events.findLastIndex(({ type }) => type === 'step_started');
  // A message changes nothing about whether the step is at work.
  const own = events.slice(Math.max(0, entered)).filter(({ type }) => type !== 'message');
  return own.reduce((sum, { type, at }, index) => {
    const next = own[index + 1];
    if (next === undefined || next.type === 'step_restarted' || !AT_WORK.has(type)) return sum;
    return sum + Date.parse(next.at) - Date.parse(at);
  }, 0);
};
