import type { FinishedJobs, JobMessage, JobSummary } from '@leo/core/api';
import type { EventLog, LoggedEvent } from '@leo/core/eventLog';
import type { PlanUsage } from '@leo/core/executor';
import { isOver } from '@leo/core/jobState';

import { messageOf, messagesOf, planIn } from './jobMessages';
import { summaryOf } from './jobSummary';
import { advance, type Progress } from './progress';

/** Every job as it is now, so that a list of them does not read the whole log. */
export type JobBoard = {
  /** Newest first. */
  readonly active: () => readonly JobSummary[];
  /** A page of the jobs that finished before the event `before`. */
  readonly finished: (before: number) => FinishedJobs;
  /** Calls back with a message for each event from now on, and returns the way to stop. */
  readonly subscribe: (listener: (message: JobMessage) => void) => () => void;
  /** What the last agent was told of the owner's plan. Null once that is out of date. */
  readonly plan: () => PlanUsage | null;
  /** The `seq` of the last event so far. */
  readonly lastSeq: () => number;
  /** The messages for the events after `seq`, in order. */
  readonly since: (seq: number) => readonly JobMessage[];
};

const PAGE = 50;

const messagesSince = (log: EventLog, seq: number): readonly JobMessage[] =>
  [...new Set(log.eventsSince(seq).map(({ jobId }) => jobId))]
    .flatMap((jobId) => messagesOf(log.eventsOf(jobId)))
    .filter(({ job }) => job.seq > seq)
    .sort((a, b) => a.job.seq - b.job.seq);

export const createJobBoard = (log: EventLog): JobBoard => {
  const jobs = new Map<string, Progress>();
  const listeners = new Set<(message: JobMessage) => void>();
  let plan: PlanUsage | null = null;
  let lastSeq = 0;
  const follow = (event: LoggedEvent): void => {
    const before = jobs.get(event.jobId);
    const after = advance(before, event);
    jobs.set(event.jobId, after);
    lastSeq = event.seq;
    plan = planIn(event) ?? plan;
    if (listeners.size === 0) return;
    const message = messageOf(before, after, event);
    for (const listener of listeners) listener(message);
  };
  // shortcut: reads the whole log. Keep a table of jobs once that slows the start.
  log.eventsSince(0).forEach(follow);
  log.subscribe(follow);

  const list = (isFinished: boolean): Progress[] =>
    [...jobs.values()].filter(({ job }) => isOver(job) === isFinished);
  return {
    active: () => list(false).reverse().map(summaryOf),
    finished: (before) => {
      const jobs = list(true)
        .filter(({ last }) => last.seq < before)
        .sort((a, b) => b.last.seq - a.last.seq);
      return { jobs: jobs.slice(0, PAGE).map(summaryOf), hasMore: jobs.length > PAGE };
    },
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    plan: () => (plan !== null && Date.parse(plan.resetsAt) > Date.now() ? plan : null),
    lastSeq: () => lastSeq,
    since: (seq) => messagesSince(log, seq),
  };
};
