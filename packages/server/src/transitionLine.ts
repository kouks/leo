import type { LoggedEvent } from '@leo/core/eventLog';
import type { Job, WaitReason } from '@leo/core/job';

const whyWaiting = (reason: WaitReason, job: Job): string => {
  if (reason === 'round_limit')
    return `has had all of its ${job.template.limits.max_rounds} rounds`;
  return reason === 'approval' ? 'needs your approval' : 'needs your answer';
};

const nextOf = (job: Job, step: string, outcome: string): string =>
  job.template.steps[step]?.next[outcome] ?? 'nowhere';

/** What the line says after the time, or null for an event that moves the job nowhere. */
const columns = (event: LoggedEvent, job: Job): readonly string[] | null => {
  if (event.type === 'done') return ['done'];
  if (event.type === 'failed') return ['failed', event.reason];
  if (event.type !== 'step_ended' && event.type !== 'waiting') return null;
  const where = [event.step, `round ${job.rounds[event.step] ?? 0}`];
  if (event.type === 'waiting') return [...where, 'waiting', whyWaiting(event.reason, job)];
  return [...where, event.outcome, `-> ${nextOf(job, event.step, event.outcome)}`];
};

const WIDTHS = [12, 8, 10];

/** One line for an event that moved a job, given the job after it. */
export const transitionLine = (event: LoggedEvent, job: Job): string | null => {
  const text = columns(event, job)?.map((column, index) => column.padEnd(WIDTHS[index] ?? 0));
  if (text === undefined) return null;
  const time = new Date(event.at).toLocaleTimeString('en-GB');
  return [event.jobId, time, ...text].join('  ').trimEnd();
};
