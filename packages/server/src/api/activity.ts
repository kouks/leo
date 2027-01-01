import type { Activity } from '@leo/core/api';
import { type Answer, type Ask, ruleIn } from '@leo/core/ask';
import { must } from '@leo/core/assert';
import type { LoggedEvent } from '@leo/core/eventLog';
import type { Job, PauseReason } from '@leo/core/job';
import { shortLine } from '@leo/core/shortLine';

import { nameOf } from './jobSummary';

type EventOf<Type extends LoggedEvent['type']> = Extract<LoggedEvent, { readonly type: Type }>;
type Line = Pick<Activity, 'text' | 'code'>;

const ENDINGS: Readonly<Record<string, string>> = {
  ok: 'done',
  pass: 'passed',
  fail: 'failed',
};

const PAUSES: Readonly<Record<Exclude<PauseReason, 'usage_limit'>, string>> = {
  owner: 'Paused by you',
  interrupt: 'Interrupted by you',
};

const clock = (date: Date): string =>
  date.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });

/** Why a job is paused, and when it goes on by itself: in the owner's time, with a day if it isn't today. */
const paused = (event: EventOf<'paused'>): string => {
  if (event.reason !== 'usage_limit') return PAUSES[event.reason];
  const until = new Date(event.until);
  const isToday = until.toDateString() === new Date(event.at).toDateString();
  const day = until.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
  return `Paused: usage limit, resumes ${isToday ? '' : `${day}, `}${clock(until)}`;
};

/** The step that sent the job back to `step`, or null when the job got there on its way forward. */
const sentBackBy = ({ template, currentStep }: Job, step: string): string | null => {
  const order = Object.keys(template.steps);
  return currentStep !== null && order.indexOf(currentStep) >= order.indexOf(step)
    ? currentStep
    : null;
};

/** Only an agent's start is worth a line: the other steps are over at once. */
const started = (job: Job, { step }: EventOf<'step_started'>): Line | null => {
  if (job.template.steps[step]?.use.definition.type !== 'agent') return null;
  const text = `${nameOf(job, step)}, round ${(job.rounds[step] ?? 0) + 1}`;
  const from = sentBackBy(job, step);
  if (from === null) return { text };
  const reason = job.note === null ? '' : `: ${job.note}`;
  return { text: `${text}. From ${nameOf(job, from)}${reason}` };
};

const ended = (job: Job, { step, outcome }: EventOf<'step_ended'>): Line => {
  const ending = ENDINGS[outcome];
  return { text: nameOf(job, step) + (ending === undefined ? `: ${outcome}` : ` ${ending}`) };
};

/** What the job asks. The question about rounds names its step itself. */
const waiting = (job: Job, { step, reason, ask }: EventOf<'waiting'>): Line => ({
  text: reason === 'human' ? `${nameOf(job, step)}: ${ask.prompt}` : ask.prompt,
  ...(ask.code !== undefined && { code: shortLine(ask.code) }),
});

const said = ({ event }: EventOf<'step_event'>): Line | null => {
  if (event.type !== 'output') return null;
  const { text, code } = event;
  return { text, ...(code !== undefined && { code }) };
};

const stepLine = (job: Job, event: Extract<LoggedEvent, { readonly step: string }>) => {
  switch (event.type) {
    case 'step_started':
      return started(job, event);
    case 'step_queued':
      return { text: 'Waiting for a free agent' };
    case 'slot_taken':
    case 'step_restarted':
      return null;
    case 'step_event':
      return said(event);
    case 'step_ended':
      return ended(job, event);
    case 'waiting':
      return waiting(job, event);
  }
};

const failed = (job: Job, { reason }: EventOf<'failed'>): Line => ({
  text: `Failed: ${reason === 'timeout' ? `${nameOf(job, job.currentStep ?? '')} ran out of time` : reason}`,
});

const labelOf = ({ choices }: Ask, answer: string): string =>
  choices.find(({ id }) => id === answer)?.label ?? answer;

const answered = (job: Job, answer: Answer): Line => {
  if ('text' in answer) return { text: `You: ${answer.text}` };
  const ask = must(job.ask, 'An answer has an ask');
  const rule = ruleIn({ ask, answer });
  if (rule !== null) {
    return { text: `You: Always allow ${nameOf(job, job.currentStep ?? '')} to run`, code: rule };
  }
  const label = labelOf(ask, answer.choice);
  return { text: `You: ${label}${answer.note === undefined ? '' : `. ${answer.note}`}` };
};

const jobLine = (
  job: Job,
  event: EventOf<'message' | 'answered' | 'paused' | 'resumed' | 'stopped' | 'failed' | 'done'>,
): Line => {
  switch (event.type) {
    case 'message':
      return { text: `You: ${event.text}` };
    case 'answered':
      return answered(job, event.answer);
    case 'paused':
      return { text: paused(event) };
    case 'resumed':
      return { text: 'Resumed' };
    case 'stopped':
      return { text: 'Stopped by you' };
    case 'failed':
      return failed(job, event);
    case 'done':
      return { text: 'Done' };
  }
};

/** An event in words, given the job before it. Null when it says nothing worth a line. */
export const activityOf = (before: Job | undefined, event: LoggedEvent): Activity | null => {
  if (event.type === 'started') return null;
  const job = must(before, `Job ${event.jobId} has not started`);
  const line = 'step' in event ? stepLine(job, event) : jobLine(job, event);
  return line && { seq: event.seq, at: event.at, ...line };
};
