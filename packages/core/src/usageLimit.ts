import type { EventLog, LoggedEvent } from './eventLog';
import { inLine } from './inLine';
import type { JobRuns } from './jobRuns';

const MINUTE_MS = 60_000;

/** When the plan has more to give, if the event says that it has no more. */
const untilIn = (event: LoggedEvent): number =>
  event.type === 'paused' && event.reason === 'usage_limit' ? Date.parse(event.until) : 0;

/** Calls back at a time, or sooner: a timer stands still while the computer sleeps. */
const callAt = (time: number, callback: () => void): NodeJS.Timeout =>
  setTimeout(callback, Math.min(time - Date.now(), MINUTE_MS)).unref();

type Parts = { readonly log: EventLog; readonly runs: JobRuns };

/** Goes on with the jobs that the limit paused, in that order. */
const resumeJobs = ({ log, runs }: Parts): void => {
  for (const { id, status, reason } of inLine(log.eventsSince(0))) {
    if (status !== 'paused' || reason !== 'usage_limit') continue;
    runs.record({ jobId: id, type: 'resumed' });
    runs.start(id);
  }
};

/**
 * Starts no agent while the plan's usage limit is reached, and then goes on with the jobs that it
 * paused. An agent that is at work meets the limit by itself.
 *
 * shortcut: a limit of one model alone keeps the others waiting too. Tell them apart if that ever
 * costs the owner time.
 */
export const createUsageLimit = ({ log, runs }: Parts) => {
  let until = 0;
  let timer: NodeJS.Timeout | undefined;

  /** Goes on with the jobs if the time has come, and else looks again later. */
  const check = (): void => {
    if (until > Date.now()) {
      lookLater();
      return;
    }
    runs.agents.letGo();
    resumeJobs({ log, runs });
  };
  const lookLater = (): void => {
    clearTimeout(timer);
    timer = callAt(until, check);
  };
  const hold = (time: number): void => {
    until = Math.max(until, time);
    if (until > Date.now()) runs.agents.hold();
  };
  const unsubscribe = log.subscribe((event) => {
    const time = untilIn(event);
    if (time === 0) return;
    hold(time);
    lookLater();
  });

  return {
    /** Finds out from the log whether the limit was reached when Leo stopped. */
    begin: (events: readonly LoggedEvent[]) => {
      hold(events.reduce((last, event) => Math.max(last, untilIn(event)), 0));
    },
    check,
    close: () => {
      clearTimeout(timer);
      unsubscribe();
    },
  };
};
