import type { EventLog, LoggedEvent } from './eventLog';
import type { Executors } from './executor';
import type { Job, JobTemplate } from './job';
import { applyEvent, jobState } from './jobState';
import { type RecordEvent, runJob } from './runJob';
import { createScheduler } from './scheduler';
import type { StepLibrary } from './stepLibrary';
import type { Template } from './template';

export type EngineOptions = {
  readonly log: EventLog;
  readonly steps: Pick<StepLibrary, 'resolveStep'>;
  readonly executors: Executors;
  /** How many agent steps may run at once. */
  readonly agentSlots?: number;
};

export type Engine = {
  /** Starts a job and returns its id. The job runs on in the background. */
  readonly startJob: (template: Template, inputs: Job['inputs']) => string;
  /** Carries on with every job in the log that was running when Leo stopped. */
  readonly resume: () => void;
  /** The ids of the jobs that wait for an agent slot, first in line first. */
  readonly queue: () => readonly string[];
  /** Resolves once every job is over or halted. */
  readonly idle: () => Promise<void>;
  /** Ends the steps that run and resolves once they have. Their jobs carry on with `resume`. */
  readonly close: () => Promise<void>;
};

const snapshot = (template: Template, { resolveStep }: EngineOptions['steps']): JobTemplate => ({
  ...template,
  steps: Object.fromEntries(
    Object.entries(template.steps).map(([key, { use, next }]) => [
      key,
      { use: resolveStep(use), next },
    ]),
  ),
});

const IN_LINE = { running: 0, queued: 1, neither: 2 } as const;

const placeInLine = ({ queued, currentStep, outcome }: Job): keyof typeof IN_LINE => {
  if (queued) return 'queued';
  return currentStep !== null && outcome === null ? 'running' : 'neither';
};

/** Every job, in the order they get slots after a restart: running steps, then the queue as it was. */
const inLine = (events: readonly LoggedEvent[]): readonly Job[] =>
  [...Map.groupBy(events, ({ jobId }) => jobId).values()]
    .map((own) => ({ job: jobState(own), last: own.at(-1)?.seq ?? 0 }))
    .sort((a, b) => IN_LINE[placeInLine(a.job)] - IN_LINE[placeInLine(b.job)] || a.last - b.last)
    .map(({ job }) => job);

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

export const createEngine = (options: EngineOptions): Engine => {
  const { log, steps, executors, agentSlots = 3 } = options;
  const scheduler = createScheduler(agentSlots);
  const moving = new Map<string, Promise<void>>();
  const closing = new AbortController();
  const { signal } = closing;

  const record = recordTo(log, signal);
  const move = (job: Job): void => {
    const run = runJob(job, { executors, record, scheduler, signal })
      .catch((error: unknown) => {
        if (!signal.aborted) throw error;
      })
      .finally(() => moving.delete(job.id));
    moving.set(job.id, run);
  };
  const idle = async (): Promise<void> => {
    while (moving.size > 0) await Promise.all(moving.values());
  };

  return {
    startJob: (template, inputs) => {
      const jobId = String(log.jobCount() + 1);
      const started = { type: 'started', template: snapshot(template, steps), inputs } as const;
      move(record(undefined, structuredClone({ jobId, ...started })));
      return jobId;
    },
    resume: () => {
      // shortcut: reads the whole log. Keep a table of unfinished jobs once that slows the start.
      for (const job of inLine(log.eventsSince(0))) if (!moving.has(job.id)) move(job);
    },
    queue: scheduler.queue,
    idle,
    close: () => {
      closing.abort();
      return idle();
    },
  };
};
