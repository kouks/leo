import { VisuallyHidden } from 'react-aria-components';

import type { ListedJob } from '../listedJob';
import * as css from './StepBar.css';

export type StepBarProps = Pick<ListedJob, 'step' | 'status' | 'statusLabel'>;

/** How far a job is, and the step it is in. What it is there for, unless it works: "Spec · Question". */
export const StepBar = ({ step, status, statusLabel }: StepBarProps) => {
  if (step === null) return statusLabel;
  const { name, place, of } = step;
  return (
    <>
      <span className={css.track}>
        <span className={css.statuses[status]} style={{ width: `${(100 * place) / of}%` }} />
      </span>
      {status === 'running' ? name : `${name} · ${statusLabel}`}
      <VisuallyHidden elementType="span">
        , step {place} of {of}
      </VisuallyHidden>
    </>
  );
};
