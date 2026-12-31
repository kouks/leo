import { randomUUID } from 'node:crypto';

import type { EventLog } from './eventLog';
import type { Executors } from './executor';
import type { Job, JobTemplate } from './job';
import { applyEvent, jobState } from './jobState';
import { type RecordEvent, runJob } from './runJob';
import type { StepLibrary } from './stepLibrary';
import type { Template } from './template';

export type EngineOptions = {
  readonly log: EventLog;
  readonly steps: Pick<StepLibrary, 'resolveStep'>;
  readonly executors: Executors;
  readonly newId?: () => string;
};

export type Engine = {
  /** Starts a job and returns its id. The job runs on in the background. */
  readonly startJob: (template: Template, inputs: Job['inputs']) => string;
  /** Carries on with every job in the log that was running when Leo stopped. */
  readonly resume: () => void;
  /** Resolves once every job is over or halted. */
  readonly idle: () => Promise<void>;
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

export const createEngine = (options: EngineOptions): Engine => {
  const { log, steps, executors, newId = randomUUID } = options;
  const moving = new Map<string, Promise<void>>();

  const record: RecordEvent = (job, event) => {
    // Checked first: an event that cannot happen would make the job's log unreadable.
    const after = applyEvent(job, event);
    log.append(event);
    return after;
  };

  const move = (job: Job): void => {
    const run = runJob(job, executors, record).finally(() => moving.delete(job.id));
    moving.set(job.id, run);
  };

  return {
    startJob: (template, inputs) => {
      const jobId = newId();
      const started = {
        jobId,
        type: 'started',
        template: snapshot(template, steps),
        inputs,
      } as const;
      move(record(undefined, structuredClone(started)));
      return jobId;
    },
    resume: () => {
      // shortcut: reads the whole log. Keep a table of unfinished jobs once that slows the start.
      for (const [jobId, events] of Map.groupBy(log.eventsSince(0), (event) => event.jobId)) {
        if (!moving.has(jobId)) move(jobState(events));
      }
    },
    idle: async () => {
      while (moving.size > 0) await Promise.all(moving.values());
    },
  };
};
