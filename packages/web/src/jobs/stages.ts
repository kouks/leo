import type { JobSummary } from '@leo/core/api';
import type { Job, JobStatus } from '@leo/core/job';

/** A step of a template, by its key and the name the UI shows. */
export type Stage = { readonly key: string; readonly name: string };

/** A job as the stage matrix shows it. */
export type StageJob = Pick<JobSummary, 'id' | 'status' | 'currentStep' | 'source'> & {
  readonly number: number;
  readonly name: string;
  /** The status in a word: "Working", "Question". A job that is over shows it. */
  readonly statusLabel: string;
  /** How long ago it last changed: "2 min". */
  readonly updated: string;
  readonly href: string;
};

/** `held` is paused, stopped or failed. A step the job has yet to reach is `ahead`. */
export type StageState = 'done' | 'now' | 'wait' | 'held' | 'ahead';

const CURRENT: Readonly<Record<JobStatus, StageState>> = {
  running: 'now',
  waiting: 'wait',
  paused: 'held',
  stopped: 'held',
  failed: 'held',
  done: 'done',
};

/** Whether a job has come to its end, a good one or not. */
export const isOver = ({ status }: Pick<Job, 'status'>): boolean =>
  status === 'done' || status === 'failed' || status === 'stopped';

/** Where a job is in its template: one state per step, in order. */
export const stageStates = (
  steps: readonly Stage[],
  { status, currentStep }: Pick<Job, 'status' | 'currentStep'>,
): readonly StageState[] => {
  const current = steps.findIndex(({ key }) => key === currentStep);
  return steps.map((_, index) => {
    if (index === current) return CURRENT[status];
    return index < current ? 'done' : 'ahead';
  });
};
