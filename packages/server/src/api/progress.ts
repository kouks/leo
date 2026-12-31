import type { LoggedEvent } from '@leo/core/eventLog';
import type { Job } from '@leo/core/job';
import { applyEvent } from '@leo/core/jobState';

/** A job after some of its events, and when they happened. */
export type Progress = {
  readonly job: Job;
  readonly startedAt: string;
  readonly last: Pick<LoggedEvent, 'seq' | 'at'>;
};

export const advance = (before: Progress | undefined, event: LoggedEvent): Progress => ({
  job: applyEvent(before?.job, event),
  startedAt: before?.startedAt ?? event.at,
  last: { seq: event.seq, at: event.at },
});
