import type { InboxItem } from '@leo/core/ask';

import { Fold } from '@/ui/Fold/Fold';

import { AskForm } from '../AskForm/AskForm';
import * as css from './TurnPanel.css';
import { useTurnPanel } from './TurnPanel.hooks';

export type TurnPanelProps = {
  /** What the job waits for. Without one, the panel is shut. */
  readonly item: InboxItem | null;
};

/** What a job needs from its owner, and the answers to it. It shuts once it has one. */
export const TurnPanel = (props: TurnPanelProps) => {
  const { shown, isOpen, refs, handleAnswer } = useTurnPanel(props);
  return (
    <div className={css.root} ref={refs.root} tabIndex={-1}>
      <Fold isOpen={isOpen}>
        {shown !== null && (
          <section className={css.panel} aria-label="Needs you">
            <h2 className={css.ask} ref={refs.heading} tabIndex={-1}>
              {shown.ask.prompt}
            </h2>
            <AskForm key={shown.id} ask={shown.ask} onAnswer={handleAnswer} />
          </section>
        )}
      </Fold>
    </div>
  );
};
