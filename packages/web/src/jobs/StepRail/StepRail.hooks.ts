import { type StageState, stageStates } from '../stages';
import type { StepRailProps } from './StepRail';

/** What a dot says, in words. */
const WORDS: Readonly<Record<StageState, string | null>> = {
  done: 'done',
  now: 'working',
  wait: 'waiting for you',
  held: 'on hold',
  ahead: null,
};

export const useStepRail = ({ steps, job }: StepRailProps) => {
  const states = stageStates(steps, job);
  return {
    stops: steps.map(({ key, name }, index) => {
      const state = states[index] ?? 'ahead';
      return { key, name, state, words: WORDS[state], isCurrent: key === job.currentStep };
    }),
  };
};
