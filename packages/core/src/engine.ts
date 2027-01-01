import type { InboxItem } from './ask';
import type { EventLog, LoggedEvent } from './eventLog';
import type { Executors } from './executor';
import { openItems } from './inbox';
import type { Job, JobTemplate } from './job';
import { createJobRuns } from './jobRuns';
import { jobState } from './jobState';
import { type OwnerActions, ownerActions } from './ownerActions';
import type { RecordEvent } from './runJob';
import type { StepLibrary } from './stepLibrary';
import type { Template } from './template';

export type EngineOptions = {
  readonly log: EventLog;
  readonly steps: Pick<StepLibrary, 'resolveStep' | 'saveStep'>;
  readonly executors: Executors;
  /** How many agent steps may run at once. */
  readonly agentSlots?: number;
};

export type Engine = OwnerActions & {
  /** Starts a job and returns its id. The job runs on in the background. */
  readonly startJob: (template: Template, inputs: Job['inputs']) => string;
  /** Carries on with every job in the log that was running when Leo stopped. */
  readonly carryOn: () => void;
  /** What waits for the owner, oldest first. */
  readonly inbox: () => readonly InboxItem[];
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

/** Marks a step that was under way when Leo stopped as run again. */
const restart = (job: Job, record: RecordEvent): void => {
  const { id: jobId, status, currentStep: step } = job;
  if (status === 'running' && step !== null && placeInLine(job) === 'running') {
    record({ jobId, type: 'step_restarted', step });
  }
};

export const createEngine = (options: EngineOptions): Engine => {
  const { log, steps } = options;
  const runs = createJobRuns(options);
  const { record } = runs;

  return {
    startJob: (template, inputs) => {
      const jobId = String(log.jobCount() + 1);
      const started = { type: 'started', template: snapshot(template, steps), inputs } as const;
      record(structuredClone({ jobId, ...started }));
      runs.start(jobId);
      return jobId;
    },
    carryOn: () => {
      // shortcut: reads the whole log. Keep a table of unfinished jobs once that slows the start.
      for (const job of inLine(log.eventsSince(0))) {
        if (runs.has(job.id)) continue;
        restart(job, record);
        runs.start(job.id);
      }
    },
    inbox: () => openItems(log),
    ...ownerActions({ log, steps, runs }),
    queue: runs.queue,
    idle: runs.idle,
    close: runs.close,
  };
};
