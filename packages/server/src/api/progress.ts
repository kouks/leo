import type { LoggedEvent } from '@leo/core/eventLog';
import type { Job } from '@leo/core/job';
import { applyEvent } from '@leo/core/jobState';

/** A job after some of its events, and when they happened. */
export type Progress = {
  readonly job: Job;
  readonly startedAt: string;
  /** What its agents have used. */
  readonly tokens: number;
  readonly last: Pick<LoggedEvent, 'seq' | 'at'>;
};

const tokensIn = (event: LoggedEvent): number =>
  event.type === 'step_event' && event.event.type === 'usage' ? event.event.tokens : 0;

export const advance = (before: Progress | undefined, event: LoggedEvent): Progress => ({
  job: applyEvent(before?.job, event),
  startedAt: before?.startedAt ?? event.at,
  tokens: (before?.tokens ?? 0) + tokensIn(event),
  last: { seq: event.seq, at: event.at },
});
