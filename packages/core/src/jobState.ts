import { invariant, must } from './assert';
import type { Job, JobStatus, WaitReason } from './job';
import type { JobEvent } from './jobEvent';

type EventType = JobEvent['type'];

const STATUS_AFTER: Readonly<Record<EventType, JobStatus>> = {
  started: 'running',
  step_started: 'running',
  step_queued: 'running',
  slot_taken: 'running',
  step_restarted: 'running',
  step_event: 'running',
  step_ended: 'running',
  waiting: 'waiting',
  paused: 'paused',
  resumed: 'running',
  stopped: 'stopped',
  failed: 'failed',
  done: 'done',
};

/** Where a job is. A running job is before its first step, queued for or in a step, or between two. */
type Place =
  Exclude<JobStatus, 'running'> | 'before_steps' | 'queued' | 'in_step' | 'between_steps';

/** The events a job takes in each place. The two kinds of waiting go by their reason. */
const TAKES: Readonly<Record<Place, readonly (Exclude<EventType, 'waiting'> | WaitReason)[]>> = {
  before_steps: ['step_started', 'paused', 'stopped', 'failed'],
  queued: ['slot_taken', 'paused', 'stopped', 'failed'],
  in_step: [
    'step_queued',
    'step_restarted',
    'step_event',
    'step_ended',
    'human',
    'paused',
    'stopped',
    'failed',
  ],
  between_steps: ['step_started', 'round_limit', 'paused', 'stopped', 'failed', 'done'],
  waiting: ['resumed', 'stopped'],
  paused: ['resumed', 'stopped'],
  stopped: [],
  failed: [],
  done: [],
};

/** Whether nothing can happen to a job any more. */
export const isOver = ({ status }: Pick<Job, 'status'>): boolean =>
  status !== 'running' && TAKES[status].length === 0;

const placeOf = (job: Job): Place => {
  if (job.status !== 'running') return job.status;
  if (job.currentStep === null) return 'before_steps';
  if (job.queued) return 'queued';
  return job.outcome === null ? 'in_step' : 'between_steps';
};

const fits = (job: Job, event: JobEvent): boolean => {
  const place = placeOf(job);
  const inStep = place === 'queued' || place === 'in_step';
  if (inStep && 'step' in event && event.step !== job.currentStep) return false;
  return TAKES[place].includes(event.type === 'waiting' ? event.reason : event.type);
};

const roundsOf = (job: Job, step: string): number => job.rounds[step] ?? 0;

const stepAfter = (job: Job, event: JobEvent): Partial<Job> => {
  if (event.type === 'step_ended') {
    const { outcome, note = null, checks = [], commit = job.commit } = event;
    return { outcome, note, checks, commit };
  }
  if (event.type !== 'step_started') return {};
  const { step } = event;
  invariant(job.template.steps[step], `Step "${step}" is not in the template`);
  return {
    currentStep: step,
    outcome: null,
    rounds: { ...job.rounds, [step]: roundsOf(job, step) + 1 },
  };
};

/** The job after an event. Throws if the event cannot happen to the job as it is. */
export const applyEvent = (job: Job | undefined, event: JobEvent): Job => {
  if (job === undefined) {
    const { jobId: id, type } = event;
    invariant(type === 'started', `Job ${id} has not started, so it cannot take ${type}`);
    const { template, inputs } = event;
    const position = { currentStep: null, queued: false, outcome: null, rounds: {} };
    const handover = { note: null, checks: [], commit: null };
    return { id, template, inputs, status: 'running', reason: null, ...position, ...handover };
  }
  invariant(
    event.jobId === job.id && fits(job, event),
    `Job ${job.id} is ${job.status} and cannot take ${JSON.stringify(event)}`,
  );
  const reason = 'reason' in event ? event.reason : null;
  const queued = event.type === 'step_queued';
  return { ...job, status: STATUS_AFTER[event.type], reason, queued, ...stepAfter(job, event) };
};

/** A job as its events left it. */
export const jobState = (events: readonly JobEvent[]): Job =>
  must(
    events.reduce<Job | undefined>((job, event) => applyEvent(job, event), undefined),
    'A job with no events has no state',
  );

const enter = (job: Job, step: string): JobEvent => {
  const { limits, steps } = job.template;
  if (steps[step] === undefined) {
    return { jobId: job.id, type: 'failed', reason: `Step "${step}" is not in the template` };
  }
  return roundsOf(job, step) < limits.max_rounds
    ? { jobId: job.id, type: 'step_started', step }
    : { jobId: job.id, type: 'waiting', step, reason: 'round_limit' };
};

const afterStep = (job: Job, step: string, outcome: string): JobEvent => {
  const target = job.template.steps[step]?.next[outcome];
  if (target === 'done') return { jobId: job.id, type: 'done' };
  if (target !== undefined) return enter(job, target);
  const reason = `Step "${step}" ended with "${outcome}", which leads nowhere`;
  return { jobId: job.id, type: 'failed', reason };
};

/** The event that moves a job on when no step is under way. Null when there is nothing to do. */
export const nextTransition = (job: Job): JobEvent | null => {
  if (job.status !== 'running') return null;
  if (job.currentStep !== null) {
    return job.outcome === null ? null : afterStep(job, job.currentStep, job.outcome);
  }
  const [first] = Object.keys(job.template.steps);
  return first === undefined
    ? { jobId: job.id, type: 'failed', reason: 'The template has no steps' }
    : enter(job, first);
};
