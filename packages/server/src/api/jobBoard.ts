import type { JobSummary } from '@leo/core/api';
import type { EventLog, LoggedEvent } from '@leo/core/eventLog';
import type { JobStatus } from '@leo/core/job';

import { summaryOf } from './jobSummary';
import { advance, type Progress } from './progress';

/** Every job as it is now, so that a list of them does not read the whole log. */
export type JobBoard = {
  /** Newest first. */
  readonly active: () => readonly JobSummary[];
  /** The one that finished last first. */
  readonly finished: () => readonly JobSummary[];
};

const FINISHED: ReadonlySet<JobStatus> = new Set(['done', 'stopped', 'failed']);

export const createJobBoard = (log: EventLog): JobBoard => {
  const jobs = new Map<string, Progress>();
  const follow = (event: LoggedEvent): void => {
    jobs.set(event.jobId, advance(jobs.get(event.jobId), event));
  };
  // shortcut: reads the whole log. Keep a table of jobs once that slows the start.
  log.eventsSince(0).forEach(follow);
  log.subscribe(follow);

  const list = (isFinished: boolean): Progress[] =>
    [...jobs.values()].filter(({ job }) => FINISHED.has(job.status) === isFinished);
  return {
    active: () => list(false).reverse().map(summaryOf),
    finished: () =>
      list(true)
        .sort((a, b) => b.last.seq - a.last.seq)
        .map(summaryOf),
  };
};
