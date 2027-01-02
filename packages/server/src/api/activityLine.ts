import type { Activity } from '@leo/core/activity';
import { type Answer, type Ask, ruleIn } from '@leo/core/ask';
import { must } from '@leo/core/assert';
import type { LoggedEvent } from '@leo/core/eventLog';
import type { Job, PauseReason } from '@leo/core/job';
import { shortLine } from '@leo/core/shortLine';

import { callLine } from '../integrations/callLine';
import { nameOf } from './jobSummary';

type EventOf<Type extends LoggedEvent['type']> = Extract<LoggedEvent, { readonly type: Type }>;
type Line = Pick<Activity, 'text' | 'code' | 'isFromOwner'>;

const ENDINGS: Readonly<Record<string, string>> = {
  ok: 'Done',
  pass: 'Passed',
  fail: 'Failed',
  approve: 'Approved',
  changes: 'Changes requested',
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

/** An outcome of the owner's own steps is in its own words: `not_sure` is "Not sure". */
const ended = ({ outcome }: EventOf<'step_ended'>): string => {
  const words = outcome.replaceAll(/[_-]/g, ' ');
  return ENDINGS[outcome] ?? words.charAt(0).toUpperCase() + words.slice(1);
};

const waiting = ({ ask }: EventOf<'waiting'>): Line => ({
  text: ask.prompt,
  ...(ask.code !== undefined && { code: shortLine(ask.code) }),
});

const said = ({ event }: EventOf<'step_event'>): Line | null => {
  if (event.type === 'writing') return callLine(event.service, event.action, event.parameters);
  if (event.type !== 'output') return null;
  const { text, code } = event;
  return { text, ...(code !== undefined && { code }) };
};

const stepLine = (event: Extract<LoggedEvent, { readonly step: string }>): Line | null => {
  switch (event.type) {
    case 'step_started':
      return { text: 'Started' };
    case 'step_queued':
      return { text: 'Waiting for a free agent' };
    case 'slot_taken':
    case 'step_restarted':
      return null;
    case 'step_event':
      return said(event);
    case 'step_ended':
      return { text: ended(event) };
    case 'waiting':
      return waiting(event);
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
      return { text: `You: ${event.text}`, isFromOwner: true };
    case 'answered':
      return { ...answered(job, event.answer), isFromOwner: true };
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

/** What an event says to the owner, given the job before it. Null when that is nothing. */
export const lineOf = (job: Job, event: Exclude<LoggedEvent, EventOf<'started'>>): Line | null =>
  'step' in event ? stepLine(event) : jobLine(job, event);
