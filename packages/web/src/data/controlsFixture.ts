import type { ControlProblems } from '@leo/core/controls';
import type { JobStatus } from '@leo/core/job';

const all = (why: string): ControlProblems => ({
  message: why,
  interrupt: why,
  pause: why,
  resume: why,
  stop: why,
});

const OVER = all('The job is over');

/** What the server says of a job with an agent's step. */
export const CONTROLS: Readonly<Record<JobStatus, ControlProblems>> = {
  running: {
    message: null,
    interrupt: null,
    pause: null,
    resume: 'The job is not paused',
    stop: null,
  },
  waiting: { ...all('The job waits for your answer'), stop: null },
  paused: { ...all('The job is paused'), message: null, resume: null, stop: null },
  done: OVER,
  failed: OVER,
  stopped: OVER,
};

/** The same while a script runs. */
export const IN_SCRIPT: ControlProblems = {
  ...CONTROLS.running,
  message: 'No agent is at work',
  interrupt: 'No agent is at work',
};
