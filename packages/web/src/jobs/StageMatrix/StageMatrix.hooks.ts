import type { StageMatrixProps } from './StageMatrix';

const NAME = 230;
const SOURCE = 80;
const STAGE = 84;
/** The least the time beside the steps needs. */
const TIME = 72;

export const useStageMatrix = ({ steps }: StageMatrixProps) => ({
  columns: [NAME, SOURCE, ...steps.map(() => STAGE)],
  minWidth: NAME + SOURCE + STAGE * steps.length + TIME,
});
