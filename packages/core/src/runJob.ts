import { must } from './assert';
import type { Executors, StepContext, StepEvent } from './executor';
import type { Job } from './job';
import type { JobEvent } from './jobEvent';
import { nextTransition } from './jobState';
import type { Scheduler } from './scheduler';

/** Writes an event to the log and returns the job after it. */
export type RecordEvent = (job: Job | undefined, event: JobEvent) => Job;

export type JobRunner = {
  readonly executors: Executors;
  readonly record: RecordEvent;
  /** Agent steps share its slots. */
  readonly scheduler: Scheduler;
  /** Aborts once the engine closes. */
  readonly signal: AbortSignal;
};

const contextOf = (
  job: Job,
  { signal }: Pick<JobRunner, 'signal'>,
): StepContext & { readonly key: string } => {
  const key = must(job.currentStep, `Job ${job.id} is in no step`);
  return {
    key,
    job,
    step: must(job.template.steps[key], `Job ${job.id} has no step "${key}"`).use,
    round: must(job.rounds[key], `Job ${job.id} never entered "${key}"`),
    note: job.note,
    signal,
  };
};

/** The job event for what an executor said. */
const eventOf = (jobId: string, step: string, event: StepEvent): JobEvent => {
  switch (event.type) {
    case 'output':
    case 'session':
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

const runExecutor = async (started: Job, runner: JobRunner): Promise<Job> => {
  const { executors, record } = runner;
  const { key, ...context } = contextOf(started, runner);
  let job = started;
  try {
    for await (const event of executors[context.step.definition.type].run(context)) {
      job = record(job, eventOf(job.id, key, event));
      if (event.type === 'ended' || event.type === 'waiting') return job;
    }
    return record(job, failure(job.id, `Step "${key}" stopped without an outcome`));
  } catch (error) {
    return record(job, failure(job.id, error));
  }
};

/** Takes a slot, after a wait in the queue if none is free. The job is `queued` if it waited. */
const takeSlot = async (job: Job, step: string, runner: JobRunner): Promise<Job> => {
  const { record, scheduler } = runner;
  const free = scheduler.tryTake();
  if (free && !job.queued) return job;
  // A job that was in the queue when Leo stopped is in the log as queued already.
  const queued = job.queued ? job : record(job, { jobId: job.id, type: 'step_queued', step });
  if (!free) await scheduler.wait(job.id);
  return queued;
};

const runStep = async (job: Job, runner: JobRunner): Promise<Job> => {
  const { key, step } = contextOf(job, runner);
  if (step.definition.type !== 'agent') return runExecutor(job, runner);
  const ready = await takeSlot(job, key, runner);
  try {
    const taken = { jobId: job.id, type: 'slot_taken', step: key } as const;
    return await runExecutor(ready.queued ? runner.record(ready, taken) : ready, runner);
  } finally {
    runner.scheduler.release();
  }
};

/** Runs a job until it is over or halted. What comes next is `nextTransition`'s decision. */
export const runJob = async (started: Job, runner: JobRunner): Promise<void> => {
  let job = started;
  while (job.status === 'running') {
    const next = nextTransition(job);
    job = next === null ? await runStep(job, runner) : runner.record(job, next);
  }
};
