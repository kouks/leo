import { must } from './assert';
import type { EventLog } from './eventLog';
import type { Executors } from './executor';
import type { Job } from './job';
import { applyEvent, jobState } from './jobState';
import { messagesTo } from './messages';
import { type RecordEvent, runJob } from './runJob';
import { createScheduler, type Scheduler } from './scheduler';
import { timeAtWork } from './timeAtWork';

export type JobRunsOptions = {
  readonly log: EventLog;
  readonly executors: Executors;
  readonly agentSlots?: number;
};

/** The jobs under way in one engine. */
export type JobRuns = {
  /** Runs a job in the background, from where it is, once its last run is over. */
  readonly start: (jobId: string) => void;
  readonly has: (jobId: string) => boolean;
  /** Resolves once nothing of the job runs. */
  readonly ended: (jobId: string) => Promise<unknown>;
  /** Cuts a job's step short. Nothing more is recorded of it. */
  readonly abort: (jobId: string) => void;
  /** Writes an event to the log, until the runs are closed. */
  readonly record: RecordEvent;
  /** Who waits for an agent slot, and the way to keep them all waiting. */
  readonly agents: Pick<Scheduler, 'queue' | 'ahead' | 'hold' | 'letGo'>;
  readonly idle: () => Promise<void>;
  /** Cuts every step short, and resolves once they have ended. */
  readonly close: () => Promise<void>;
};

type Run = { readonly stopping: AbortController; readonly ended: Promise<unknown> };

/** Writes events to the log, each on top of everything that happened to its job before. */
const createRecorder = (log: EventLog) => {
  /** The running jobs, so that the log is not read again for each of their events. */
  const running = new Map<string, Job>();
  const jobBefore = (jobId: string): Job | undefined => {
    const known = running.get(jobId);
    if (known !== undefined) return known;
    const events = log.eventsOf(jobId);
    return events.length === 0 ? undefined : jobState(events);
  };
  return {
    jobOf: (jobId: string): Job => must(jobBefore(jobId), `There is no job ${jobId}`),
    recordUntil:
      (signal: AbortSignal): RecordEvent =>
      (event) => {
        // A step that was cut short has not ended: it runs again once the job carries on.
        signal.throwIfAborted();
        // Checked first: an event that cannot happen would make the job's log unreadable.
        const after = applyEvent(jobBefore(event.jobId), event);
        log.append(event);
        if (after.status === 'running') running.set(after.id, after);
        else running.delete(after.id);
        return after;
      },
  };
};

/** What a run reads of its job's log. */
const readingsOf = (log: EventLog, jobId: string) => ({
  timeAtWork: () => timeAtWork(log.eventsOf(jobId)),
  listen: () => messagesTo(log, jobId),
});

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

const allEnded = async (runs: ReadonlyMap<string, Run>): Promise<void> => {
  while (runs.size > 0) await Promise.all([...runs.values()].map(({ ended }) => ended));
};

export const createJobRuns = ({ log, executors, agentSlots = 3 }: JobRunsOptions): JobRuns => {
  const { jobOf, recordUntil } = createRecorder(log);
  const scheduler = createScheduler(agentSlots);
  const runs = new Map<string, Run>();
  const closing = new AbortController();

  return {
    start: (jobId) => {
      const stopping = new AbortController();
      const signal = AbortSignal.any([closing.signal, stopping.signal]);
      const options = {
        ...{ executors, scheduler, signal },
        ...readingsOf(log, jobId),
        record: recordUntil(signal),
      };
      // A step that asks the owner may still be ending when they answer.
      const before = runs.get(jobId)?.ended;
      // The owner may have said something in the meantime.
      const run = () => runJob(jobOf(jobId), options);
      const ended = runAfter(before, signal, run).finally(() => {
        if (runs.get(jobId)?.ended === ended) runs.delete(jobId);
      });
      runs.set(jobId, { stopping, ended });
    },
    has: (jobId) => runs.has(jobId),
    ended: (jobId) => Promise.resolve(runs.get(jobId)?.ended),
    abort: (jobId) => {
      runs.get(jobId)?.stopping.abort();
    },
    record: recordUntil(closing.signal),
    agents: scheduler,
    idle: () => allEnded(runs),
    close: () => {
      closing.abort();
      return allEnded(runs);
    },
  };
};
