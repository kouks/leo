import type { Job, JobStatus } from './job';
import { isOver } from './jobState';

/** What the owner can do to a job from its screen. */
export type Control = 'message' | 'interrupt' | 'pause' | 'resume' | 'stop';

/** Why the owner cannot do each thing now, for them to read. Null for what they can. */
export type ControlProblems = Readonly<Record<Control, string | null>>;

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

export const controlProblems = (job: Job): ControlProblems => {
  const halted = HALTED[job.status];
  const isPaused = job.status === 'paused';
  const noAgent = hasAgent(job) ? null : 'No agent is at work';
  return {
    message: (isPaused ? null : halted) ?? noAgent,
    interrupt: halted ?? noAgent,
    pause: halted,
    resume: isPaused ? null : (halted ?? 'The job is not paused'),
    stop: isOver(job) ? halted : null,
  };
};
