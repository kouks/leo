import type { Job, JobStatus } from './job';
import { isOver } from './jobState';

/** Whether an agent is at work on the job, or was when it was paused. One in line for a slot is not. */
const hasAgent = ({ currentStep, queued, outcome, template }: Job): boolean =>
  outcome === null && !queued && template.steps[currentStep ?? '']?.use.definition.type === 'agent';

const OVER = 'The job is over';

const HALTED: Readonly<Record<JobStatus, string | null>> = {
  running: null,
  waiting: 'The job waits for your answer',
  paused: 'The job is paused',
  done: OVER,
  failed: OVER,
  stopped: OVER,
};

/** Why the owner cannot do each thing to the job now, for them to read. Null for what they can. */
export const controlProblems = (job: Job) => {
  const halted = HALTED[job.status];
  const isPaused = job.status === 'paused';
  const noAgent = hasAgent(job) ? null : 'No agent is at work';
  return {
    message: (isPaused ? null : halted) ?? noAgent,
    interrupt: halted ?? noAgent,
    pause: halted,
    resume: isPaused ? null : (halted ?? 'The job is not paused'),
    stop: isOver(job) ? halted : null,
  } satisfies Record<string, string | null>;
};

export type Control = keyof ReturnType<typeof controlProblems>;
