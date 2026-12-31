import { VisuallyHidden } from 'react-aria-components';

import type { Job } from '@leo/core/job';

import type { Stage } from '../stages';
import * as css from './StepRail.css';
import { useStepRail } from './StepRail.hooks';

export type StepRailProps = {
  readonly steps: readonly Stage[];
  readonly job: Pick<Job, 'status' | 'currentStep'>;
};

/** One job's steps in a line, with a dot for how far it has come. */
export const StepRail = (props: StepRailProps) => {
  const { stops } = useStepRail(props);
  return (
    <div className={css.scroller}>
      <ol className={css.rail}>
        {stops.map(({ key, name, state, words, isCurrent }) => (
          <li key={key} className={css.stops[state]} aria-current={isCurrent ? 'step' : undefined}>
            <span className={css.dots[state]} />
            <span>
              {name}
              {words !== null && <VisuallyHidden>, {words}</VisuallyHidden>}
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
};
