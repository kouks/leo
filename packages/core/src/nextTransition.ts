import type { Ask } from './ask';
import { must } from './assert';
import type { Job } from './job';
import type { JobEvent } from './jobEvent';
import { roundsOf } from './jobState';
import type { Step } from './step';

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

const APPROVE = 'approve';

const approvalAsk = ({ name }: Step): Ask => ({
  kind: 'plan',
  prompt: `Approve the ${name.toLowerCase()}?`,
  choices: [
    { id: APPROVE, label: 'Approve' },
    { id: 'changes', label: `Send back to ${name}`, needsNote: true },
  ],
});

const enter = (job: Job, step: string): JobEvent => {
  const { limits, steps } = job.template;
  if (steps[step] === undefined) {
    return { jobId: job.id, type: 'failed', reason: `Step "${step}" is not in the template` };
  }
  // Between two steps the owner is asked nothing else but to approve what a step made.
  const isOneMore = job.answer !== null && job.answer.ask.kind !== 'plan';
  const mayEnter = roundsOf(job, step) < limits.max_rounds || isOneMore;
  return mayEnter
    ? { jobId: job.id, type: 'step_started', step }
    : { jobId: job.id, type: 'waiting', step, reason: 'round_limit', ask: roundsAsk(job, step) };
};

const afterStep = (job: Job, step: string, outcome: string): JobEvent => {
  const { options, approval, id: jobId } = job;
  if (options.approve?.includes(step) === true) {
    const { definition } = must(job.template.steps[step], `Job ${jobId} has no step "${step}"`).use;
    if (approval === null) {
      return { jobId, type: 'waiting', step, reason: 'approval', ask: approvalAsk(definition) };
    }
    if (approval !== APPROVE) return enter(job, step);
  }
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
