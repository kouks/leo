import type { Activity, RunEnd } from '@leo/core/activity';
import { must } from '@leo/core/assert';
import type { LoggedEvent } from '@leo/core/eventLog';
import type { Job } from '@leo/core/job';
import { roundsOf } from '@leo/core/jobState';

import { lineOf } from './activityLine';
import { specOf } from './spec';

type Ended = Extract<LoggedEvent, { readonly type: 'step_ended' }>;

/** They happen to the job, whatever its step is doing. */
const ABOUT_JOB: ReadonlySet<LoggedEvent['type']> = new Set([
  'paused',
  'resumed',
  'stopped',
  'failed',
  'done',
]);

/** The run that an event is part of. Between two steps there is none. */
const runOf = (job: Job, event: LoggedEvent): Activity['run'] => {
  if (event.type === 'step_started') {
    return { step: event.step, round: roundsOf(job, event.step) + 1 };
  }
  const { currentStep: step, outcome } = job;
  if (ABOUT_JOB.has(event.type) || step === null || outcome !== null) return undefined;
  return { step, round: roundsOf(job, step) };
};

const madeIn = (event: Ended): Pick<RunEnd, 'spec' | 'checks' | 'changes'> => {
  const { checks, changes } = event;
  const spec = specOf(event);
  return { ...(spec && { spec }), ...(checks && { checks }), ...(changes && { changes }) };
};

const endOf = ({ template }: Job, event: LoggedEvent): RunEnd | undefined => {
  if (event.type !== 'step_ended') return undefined;
  const { step, outcome, note = null } = event;
  const order = Object.keys(template.steps);
  const next = order.indexOf(template.steps[step]?.next[outcome] ?? '');
  const isBack = next !== -1 && next <= order.indexOf(step);
  return { outcome, to: order[next] ?? null, isBack, note, ...madeIn(event) };
};

/** An event in words, given the job before it. Null when it says nothing worth a line. */
export const activityOf = (before: Job | undefined, event: LoggedEvent): Activity | null => {
  if (event.type === 'started') return null;
  const job = must(before, `Job ${event.jobId} has not started`);
  const line = lineOf(job, event);
  if (line === null) return null;
  const run = runOf(job, event);
  const end = endOf(job, event);
  const { seq, at } = event;
  return { seq, at, ...line, ...(run && { run }), ...(end && { end }) };
};
