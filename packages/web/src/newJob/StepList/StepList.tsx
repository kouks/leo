import type { StepSummary } from '@leo/core/api';

import { enter } from '@/theme/Enter.css';
import { KindBadge } from '@/ui/KindBadge/KindBadge';

import * as css from './StepList.css';

export type StepListProps = {
  readonly steps: readonly StepSummary[];
  /** Whether they have just taken the place of others. */
  readonly isNew?: boolean;
};

/** The steps of a template, in order. */
export const StepList = ({ steps, isNew = false }: StepListProps) => (
  <section className={css.root} aria-labelledby="steps">
    <h2 className={css.heading} id="steps">
      Steps
    </h2>
    <ol className={isNew ? enter : undefined}>
      {steps.map(({ key, name, type }) => (
        <li key={key} className={css.step}>
          <KindBadge type={type} />
          {name}
        </li>
      ))}
    </ol>
  </section>
);
