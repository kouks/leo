import type { StageMatrixProps } from './StageMatrix';

const NAME = 230;
const SOURCE = 80;
const STAGE = 84;
/** The least the time beside the steps needs. */
const TIME = 72;

export const useStageMatrix = ({ title, steps, jobs }: StageMatrixProps) => ({
  /** Without a job there is no link inside, so the keyboard needs another way to scroll it. */
  focusable: jobs.length === 0 ? { role: 'group', 'aria-label': title, tabIndex: 0 } : {},
  columns: [NAME, SOURCE, ...steps.map(() => STAGE)],
  minWidth: NAME + SOURCE + STAGE * steps.length + TIME,
});
