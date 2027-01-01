import { must } from './assert';
import type { Executors, StepContext, StepEvent } from './executor';
import type { Job } from './job';
import type { JobEvent } from './jobEvent';
import type { Messages } from './messages';
import { nextTransition } from './nextTransition';
import type { Scheduler } from './scheduler';
import { allowCommands, type StepRevision } from './step';

/** Writes an event to the log and returns the job after it. */
export type RecordEvent = (event: JobEvent) => Job;

export type JobRunner = {
  readonly executors: Executors;
  readonly record: RecordEvent;
  /** Agent steps share its slots. */
  readonly scheduler: Scheduler;
  /** Aborts once the job is stopped or the engine closes. */
  readonly signal: AbortSignal;
  /** What the owner says to the job from now on. */
  readonly listen: () => Messages;
  /** How long the job's current step has been at work, in milliseconds. */
  readonly timeAtWork: () => number;
};

const MINUTE_MS = 60_000;

/** What an executor says last. */
const ENDS: ReadonlySet<StepEvent['type']> = new Set(['ended', 'waiting', 'limited']);

/** The step as the job started with it, and what the owner has allowed it since. */
const stepOf = ({ allowed }: Job, step: StepRevision): StepRevision => {
  const { id, definition } = step;
  const rules = allowed[id];
  return rules === undefined ? step : { ...step, definition: allowCommands(definition, rules) };
};

const contextOf = (
  job: Job,
): Omit<StepContext, 'signal' | 'messages'> & { readonly key: string } => {
  const key = must(job.currentStep, `Job ${job.id} is in no step`);
  return {
    key,
    job,
    step: stepOf(job, must(job.template.steps[key], `Job ${job.id} has no step "${key}"`).use),
    round: must(job.rounds[key], `Job ${job.id} never entered "${key}"`),
    note: job.note,
  };
};

/** The job event for what an executor said. */
const eventOf = (jobId: string, step: string, event: StepEvent): JobEvent => {
  if (event.type === 'waiting') {
    return { jobId, type: 'waiting', step, reason: 'human', ask: event.ask };
  }
  if (event.type === 'limited') {
    return { jobId, type: 'paused', reason: 'usage_limit', until: event.until };
  }
  if (event.type === 'ended') return { ...event, jobId, type: 'step_ended', step };
  return { jobId, type: 'step_event', step, event };
};

const failure = (jobId: string, error: unknown): JobEvent => ({
  jobId,
  type: 'failed',
  reason: error instanceof Error ? error.message : String(error),
});

/** Aborts once the job's step has had all its time. */
const startTimer = (job: Job, { timeAtWork }: JobRunner) => {
  const limit = job.template.limits.step_timeout_min * MINUTE_MS;
  const timeout = new AbortController();
  const timer = setTimeout(() => {
    timeout.abort();
  }, limit - timeAtWork());
  return {
    signal: timeout.signal,
    clear: () => {
      clearTimeout(timer);
    },
  };
};

const runExecutor = async (job: Job, runner: JobRunner): Promise<Job> => {
  const { executors, record } = runner;
  const { key, ...context } = contextOf(job);
  const timer = startTimer(job, runner);
  const signal = AbortSignal.any([runner.signal, timer.signal]);
  const { messages, stop } = runner.listen();
  try {
    const { type } = context.step.definition;
    for await (const event of executors[type].run({ ...context, signal, messages })) {
      timer.signal.throwIfAborted();
      const after = record(eventOf(job.id, key, event));
      if (ENDS.has(event.type)) return after;
    }
    return record(failure(job.id, `Step "${key}" stopped without an outcome`));
  } catch (error) {
    return record(failure(job.id, timer.signal.aborted ? 'timeout' : error));
  } finally {
    stop();
    timer.clear();
  }
};

/** Takes a slot, after a wait in the queue if none is free. The job is `queued` if it waited. */
const takeSlot = async (job: Job, step: string, runner: JobRunner): Promise<Job> => {
  const { record, scheduler, signal } = runner;
  const free = scheduler.tryTake();
  if (free && !job.queued) return job;
  // A job that was in the queue when Leo stopped is in the log as queued already.
  const queued = job.queued ? job : record({ jobId: job.id, type: 'step_queued', step });
  if (!free) await scheduler.wait(job.id, signal);
  return queued;
};

const runStep = async (job: Job, runner: JobRunner): Promise<Job> => {
  const { key, step } = contextOf(job);
  if (step.definition.type !== 'agent') return runExecutor(job, runner);
  const ready = await takeSlot(job, key, runner);
  try {
    const taken = { jobId: job.id, type: 'slot_taken', step: key } as const;
    return await runExecutor(ready.queued ? runner.record(taken) : ready, runner);
  } finally {
    runner.scheduler.release();
  }
};

/** Runs a job until it is over or halted. What comes next is `nextTransition`'s decision. */
export const runJob = async (started: Job, runner: JobRunner): Promise<void> => {
  let job = started;
  while (job.status === 'running') {
    const next = nextTransition(job);
    job = next === null ? await runStep(job, runner) : runner.record(next);
  }
};
