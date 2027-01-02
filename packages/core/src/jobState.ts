import { type Answered, ruleIn } from './ask';
import { invariant, must } from './assert';
import type { Job, JobStatus, WaitReason } from './job';
import type { JobEvent } from './jobEvent';
import { messagesAfter } from './messages';

type EventType = JobEvent['type'];

const STATUS_AFTER: Readonly<Record<Exclude<EventType, 'message'>, JobStatus>> = {
  started: 'running',
  step_started: 'running',
  step_queued: 'running',
  slot_taken: 'running',
  step_restarted: 'running',
  step_event: 'running',
  step_ended: 'running',
  waiting: 'waiting',
  answered: 'running',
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
    'message',
    'paused',
    'stopped',
    'failed',
  ],
  between_steps: ['step_started', 'approval', 'round_limit', 'paused', 'stopped', 'failed', 'done'],
  waiting: ['answered', 'stopped'],
  paused: ['message', 'resumed', 'stopped'],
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

export const roundsOf = (job: Job, step: string): number => job.rounds[step] ?? 0;

const NOTHING_ASKED = { ask: null, answer: null };

const stepAfter = (job: Job, event: JobEvent): Partial<Job> => {
  if (event.type === 'step_ended') {
    const { outcome, note = null, checks = [], commit = job.commit } = event;
    const results = { ...job.results, [event.step]: { outcome, note } };
    return { outcome, note, results, checks, commit, ...NOTHING_ASKED };
  }
  if (event.type === 'step_event' && event.event.type === 'session') {
    return { session: event.event.id, answer: null };
  }
  if (event.type !== 'step_started') return {};
  const { step } = event;
  invariant(job.template.steps[step], `Step "${step}" is not in the template`);
  return {
    currentStep: step,
    outcome: null,
    approval: null,
    ...NOTHING_ASKED,
    answers: job.answers.filter(({ ask }) => ask.kind !== 'permission'),
    session: null,
    rounds: { ...job.rounds, [step]: roundsOf(job, step) + 1 },
  };
};

const allowedAfter = (job: Job, answered: Answered): Job['allowed'] => {
  const rule = ruleIn(answered);
  const id = job.template.steps[job.currentStep ?? '']?.use.id;
  if (rule === null || id === undefined) return job.allowed;
  return { ...job.allowed, [id]: [...(job.allowed[id] ?? []), rule] };
};

/** What the job asks after an event, and what it was told. */
const askAfter = (job: Job, event: JobEvent): Partial<Job> => {
  const { ask, answers } = job;
  if (event.type === 'waiting') return { ask: event.ask };
  if (event.type !== 'answered') return { ask: null };
  const answer = { ask: must(ask, 'A job that waits has an ask'), answer: event.answer };
  const isApproval = job.reason === 'approval' && 'choice' in event.answer;
  return {
    ...{ ask: null, answer, answers: [...answers, answer], allowed: allowedAfter(job, answer) },
    ...(isApproval && { approval: event.answer.choice }),
  };
};

/** The job after an event. Throws if the event cannot happen to the job as it is. */
export const applyEvent = (job: Job | undefined, event: JobEvent): Job => {
  if (job === undefined) {
    const { jobId: id, type } = event;
    invariant(type === 'started', `Job ${id} has not started, so it cannot take ${type}`);
    const { template, inputs, options = {} } = event;
    const position = { currentStep: null, queued: false, session: null, outcome: null, rounds: {} };
    const handover = { approval: null, note: null, results: {}, checks: [], commit: null };
    const halt = { reason: null, ...NOTHING_ASKED, answers: [], messages: [], allowed: {} };
    return { id, template, inputs, options, status: 'running', ...halt, ...position, ...handover };
  }
  invariant(
    event.jobId === job.id && fits(job, event),
    `Job ${job.id} is ${job.status} and cannot take ${JSON.stringify(event)}`,
  );
  const messages = messagesAfter(job.messages, event);
  // Whatever the job does, it goes on with it.
  if (event.type === 'message') return { ...job, messages };
  const reason = 'reason' in event ? event.reason : null;
  const queued = event.type === 'step_queued';
  const status = STATUS_AFTER[event.type];
  const halt = { status, reason, queued, messages };
  return { ...job, ...halt, ...askAfter(job, event), ...stepAfter(job, event) };
};

/** A job as its events left it. */
export const jobState = (events: readonly JobEvent[]): Job =>
  must(
    events.reduce<Job | undefined>((job, event) => applyEvent(job, event), undefined),
    'A job with no events has no state',
  );
