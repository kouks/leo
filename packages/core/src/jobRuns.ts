import type { EventLog } from './eventLog';
import type { Executors } from './executor';
import type { Job } from './job';
import { applyEvent } from './jobState';
import { type RecordEvent, runJob } from './runJob';
import { createScheduler } from './scheduler';
import { timeAtWork } from './timeAtWork';

export type JobRunsOptions = {
  readonly log: EventLog;
  readonly executors: Executors;
  readonly agentSlots?: number;
};

/** The jobs under way in one engine. */
export type JobRuns = {
  /** Runs a job in the background, from where it is, once its last run is over. */
  readonly start: (job: Job) => void;
  readonly has: (jobId: string) => boolean;
  /** Cuts a job's step short. Nothing more is recorded of it. */
  readonly abort: (jobId: string) => void;
  /** Writes an event to the log, until the runs are closed. */
  readonly record: RecordEvent;
  readonly queue: () => readonly string[];
  readonly idle: () => Promise<void>;
  /** Cuts every step short, and resolves once they have ended. */
  readonly close: () => Promise<void>;
};

type Run = { readonly stopping: AbortController; readonly ended: Promise<unknown> };

/** Writes events to the log until the signal aborts. */
const recordTo =
  (log: EventLog, signal: AbortSignal): RecordEvent =>
  (job, event) => {
    // A step that was cut short has not ended: it runs again once the job carries on.
    signal.throwIfAborted();
    // Checked first: an event that cannot happen would make the job's log unreadable.
    const after = applyEvent(job, event);
    log.append(event);
    return after;
  };

const runAfter = async (
  before: Promise<unknown> | undefined,
  signal: AbortSignal,
  run: () => Promise<void>,
): Promise<void> => {
  await before;
  try {
    signal.throwIfAborted();
    await run();
  } catch (error) {
    if (!signal.aborted) throw error;
  }
};

export const createJobRuns = ({ log, executors, agentSlots = 3 }: JobRunsOptions): JobRuns => {
  const scheduler = createScheduler(agentSlots);
  const runs = new Map<string, Run>();
  const closing = new AbortController();
  const timeOf = (jobId: string) => timeAtWork(log.eventsOf(jobId));
  const idle = async (): Promise<void> => {
    while (runs.size > 0) await Promise.all([...runs.values()].map(({ ended }) => ended));
  };

  return {
    start: (job) => {
      const stopping = new AbortController();
      const signal = AbortSignal.any([closing.signal, stopping.signal]);
      const record = recordTo(log, signal);
      const options = { executors, record, scheduler, signal, timeAtWork: timeOf };
      // A step that asks the owner may still be ending when they answer.
      const before = runs.get(job.id)?.ended;
      const ended = runAfter(before, signal, () => runJob(job, options)).finally(() => {
        if (runs.get(job.id)?.ended === ended) runs.delete(job.id);
      });
      runs.set(job.id, { stopping, ended });
    },
    has: (jobId) => runs.has(jobId),
    abort: (jobId) => {
      runs.get(jobId)?.stopping.abort();
    },
    record: recordTo(log, closing.signal),
    queue: scheduler.queue,
    idle,
    close: () => {
      closing.abort();
      return idle();
    },
  };
};
