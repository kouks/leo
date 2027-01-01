import { VisuallyHidden } from 'react-aria-components';

import type { StepSummary } from '@leo/core/api';
import type { Job } from '@leo/core/job';

import { Icon } from '@/ui/Icon/Icon';
import { KindBadge } from '@/ui/KindBadge/KindBadge';

import * as css from './StepCards.css';
import { useStepCards } from './StepCards.hooks';

export type StepCardsProps = {
  readonly steps: readonly StepSummary[];
  readonly job: Pick<Job, 'status' | 'currentStep'>;
  /** How many times each step has run, by its key. */
  readonly runs: Readonly<Record<string, number>>;
  /** The key of a step to point out, such as the one whose run the pointer is on. */
  readonly lit: string | null;
};

type Card = ReturnType<typeof useStepCards>['cards'][number];

const mark = ({ state, times }: Card) => (
  <span className={css.mark} aria-hidden="true">
    {times !== null && `${times}×`}
    {state === 'done' && <Icon name="check" />}
    {state !== 'done' && state !== 'ahead' && <span className={css.dots[state]} />}
  </span>
);

const words = ({ name, about, state }: Card) => (
  <span className={css.words}>
    <span className={css.names[state]}>{name}</span>
    {about !== undefined && <span className={css.about}>{about}</span>}
  </span>
);

const card = (step: Card) => (
  <li
    key={step.key}
    className={step.isLit ? `${css.cards[step.state]} ${css.lit}` : css.cards[step.state]}
    aria-current={step.isCurrent ? 'step' : undefined}
  >
    <div className={css.content}>
      <KindBadge type={step.type} isFaint={step.state === 'ahead'} />
      {words(step)}
    </div>
    {mark(step)}
    {step.words !== '' && <VisuallyHidden>{step.words}</VisuallyHidden>}
  </li>
);

/** One job's steps in a row, each with what it is and how far the job has come with it. */
export const StepCards = (props: StepCardsProps) => {
  const { scroller, cards } = useStepCards(props);
  return (
    <div ref={scroller} className={css.scroller} role="group" aria-label="Steps" tabIndex={0}>
      <ol className={css.row}>{cards.map(card)}</ol>
    </div>
  );
};
