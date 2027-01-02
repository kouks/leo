import { isOver, stageStates } from '../stages';
import type { StageRowProps } from './StageRow';

export const useStageRow = ({ steps, job }: StageRowProps) => {
  const states = stageStates(steps, job);
  const current = steps.find(({ key }) => key === job.currentStep);
  return {
    /** How it ended. Null while it goes on. */
    ending: isOver(job)
      ? ({ label: job.statusLabel, tone: job.status === 'failed' ? 'bad' : 'plain' } as const)
      : null,
    /** The dots in words, for screen readers. */
    where: current === undefined ? job.statusLabel : `${current.name}, ${job.statusLabel}`,
    stages: steps.map(({ key }, index) => {
      const state = states[index] ?? 'ahead';
      const hasFailed = state === 'held' && job.status === 'failed';
      return { key, state: hasFailed ? 'failed' : state } as const;
    }),
  };
};
