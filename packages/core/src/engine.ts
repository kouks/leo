import type { InboxItem } from './ask';
import type { EventLog } from './eventLog';
import type { Executors } from './executor';
import { openItems } from './inbox';
import type { Job, JobOptions, JobTemplate } from './job';
import { inLine, placeInLine } from './inLine';
import { createJobRuns } from './jobRuns';
import { type OwnerActions, ownerActions } from './ownerActions';
import type { RecordEvent } from './runJob';
import type { StepLibrary } from './stepLibrary';
import type { Template } from './template';
import { createUsageLimit } from './usageLimit';

export type EngineOptions = {
  readonly log: EventLog;
  readonly steps: Pick<StepLibrary, 'resolveStep' | 'saveStep'>;
  readonly executors: Executors;
  /** How many agent steps may run at once. */
  readonly agentSlots?: number;
};

export type Engine = OwnerActions & {
  /** Starts a job and returns its id. The job runs on in the background. */
  readonly startJob: (template: Template, inputs: Job['inputs'], options?: JobOptions) => string;
  /** Carries on with every job in the log that was running when Leo stopped. */
  readonly carryOn: () => void;
  /** What waits for the owner, oldest first. */
  readonly inbox: () => readonly InboxItem[];
  /** The ids of the jobs that wait for an agent slot, first in line first. */
  readonly queue: () => readonly string[];
  /** How many jobs a new one would have to wait behind. */
  readonly ahead: () => number;
  /** Resolves once nothing of the job runs. The step of a job that was stopped takes a moment. */
  readonly ended: (jobId: string) => Promise<unknown>;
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
  const limit = createUsageLimit({ log, runs });
  const { record } = runs;

  return {
    startJob: (template, inputs, options = {}) => {
      const jobId = String(log.jobCount() + 1);
      const given = { template: snapshot(template, steps), inputs, options };
      record(structuredClone({ jobId, type: 'started', ...given }));
      runs.start(jobId);
      return jobId;
    },
    carryOn: () => {
      const events = log.eventsSince(0);
      limit.begin(events);
      // shortcut: reads the whole log. Keep a table of unfinished jobs once that slows the start.
      for (const job of inLine(events)) {
        if (runs.has(job.id)) continue;
        restart(job, record);
        runs.start(job.id);
      }
      limit.check();
    },
    inbox: () => openItems(log),
    ...ownerActions({ log, steps, runs }),
    queue: runs.agents.queue,
    ahead: runs.agents.ahead,
    ended: runs.ended,
    idle: runs.idle,
    close: () => {
      limit.close();
      return runs.close();
    },
  };
};
