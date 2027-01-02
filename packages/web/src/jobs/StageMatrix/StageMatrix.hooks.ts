import { isOver } from '../stages';
import type { StageMatrixProps } from './StageMatrix';

/** Eight steps and the endings fit beside the menu on a screen of 1280 px. */
const NAME = 214;
const SOURCE = 76;
const STAGE = 76;
/** The least the time beside the steps needs. */
const TIME = 72;
/** And how a job ended, before its time. */
const ENDING = 62;

export const useStageMatrix = ({ steps, jobs }: StageMatrixProps) => ({
  columns: [NAME, SOURCE, ...steps.map(() => STAGE)],
  minWidth: NAME + SOURCE + STAGE * steps.length + TIME + (jobs.some(isOver) ? ENDING : 0),
});
