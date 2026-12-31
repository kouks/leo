import { must } from './assert';
import type { Executors, StepContext, StepEvent } from './executor';
import type { Job } from './job';
import type { JobEvent } from './jobEvent';
import { nextTransition } from './jobState';

/** Writes an event to the log and returns the job after it. */
export type RecordEvent = (job: Job | undefined, event: JobEvent) => Job;

const contextOf = (job: Job): StepContext & { readonly key: string } => {
  const key = must(job.currentStep, `Job ${job.id} is in no step`);
  return {
    key,
    job,
    step: must(job.template.steps[key], `Job ${job.id} has no step "${key}"`).use,
    round: must(job.rounds[key], `Job ${job.id} never entered "${key}"`),
    note: job.note,
    signal: new AbortController().signal,
  };
};

/** The job event for what an executor said. */
const eventOf = (jobId: string, step: string, event: StepEvent): JobEvent => {
  switch (event.type) {
    case 'output':
      return { jobId, type: 'step_event', step, event };
    case 'waiting':
      return { jobId, type: 'waiting', step, reason: 'human' };
    case 'ended':
      return { ...event, jobId, type: 'step_ended', step };
  }
};

const failure = (jobId: string, error: unknown): JobEvent => ({
  jobId,
  type: 'failed',
  reason: error instanceof Error ? error.message : String(error),
});

const runStep = async (started: Job, executors: Executors, record: RecordEvent): Promise<Job> => {
  const { key, ...context } = contextOf(started);
  let job = started;
  try {
    for await (const event of executors[context.step.definition.type].run(context)) {
      job = record(job, eventOf(job.id, key, event));
      if (event.type !== 'output') return job;
    }
    return record(job, failure(job.id, `Step "${key}" stopped without an outcome`));
  } catch (error) {
    return record(job, failure(job.id, error));
  }
};

/** Runs a job until it is over or halted. What comes next is `nextTransition`'s decision. */
export const runJob = async (
  started: Job,
  executors: Executors,
  record: RecordEvent,
): Promise<void> => {
  let job = started;
  while (job.status === 'running') {
    const next = nextTransition(job);
    job = next === null ? await runStep(job, executors, record) : record(job, next);
  }
};
