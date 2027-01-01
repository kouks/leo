import type { Job } from './job';
import { isOver } from './jobState';

/** Whether an agent is at work on the job, and not in line for a slot. */
const hasAgent = ({ status, currentStep, queued, outcome, template }: Job): boolean =>
  status === 'running' &&
  outcome === null &&
  !queued &&
  template.steps[currentStep ?? '']?.use.definition.type === 'agent';

/** Why the owner can say nothing to the job now, for them to read. Null when its agent hears it. */
export const messageProblem = (job: Job): string | null => {
  if (isOver(job)) return 'The job is over';
  if (job.status === 'waiting') return 'The job waits for your answer';
  return hasAgent(job) ? null : 'No agent is at work';
};
