import type { Ask } from './ask';
import type { Job } from './job';
import type { JobEvent } from './jobEvent';
import { roundsOf } from './jobState';

/** The choice that stops a job with no rounds left. The other one gives it one more. */
export const STOP = 'stop';

const roundsAsk = ({ template, rounds }: Job, step: string): Ask => ({
  kind: 'question',
  prompt: `${template.steps[step]?.use.definition.name} has had its ${rounds[step]} rounds. Give it another?`,
  choices: [
    { id: 'another', label: 'One more round' },
    { id: STOP, label: 'Stop the job' },
  ],
});

const enter = (job: Job, step: string): JobEvent => {
  const { limits, steps } = job.template;
  if (steps[step] === undefined) {
    return { jobId: job.id, type: 'failed', reason: `Step "${step}" is not in the template` };
  }
  // Between two steps the owner is asked nothing but this, so an answer there is one more round.
  const mayEnter = roundsOf(job, step) < limits.max_rounds || job.answers.length > 0;
  return mayEnter
    ? { jobId: job.id, type: 'step_started', step }
    : { jobId: job.id, type: 'waiting', step, reason: 'round_limit', ask: roundsAsk(job, step) };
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
