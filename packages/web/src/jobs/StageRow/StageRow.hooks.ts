import { stageStates } from '../stages';
import type { StageRowProps } from './StageRow';

export const useStageRow = ({ steps, job }: StageRowProps) => {
  const states = stageStates(steps, job);
  const current = steps.find(({ key }) => key === job.currentStep);
  return {
    /** The dots in words, for screen readers. */
    where: current === undefined ? job.statusLabel : `${current.name}, ${job.statusLabel}`,
    stages: steps.map(({ key }, index) => ({ key, state: states[index] ?? 'ahead' })),
  };
};
