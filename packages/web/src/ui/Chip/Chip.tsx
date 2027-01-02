import type { ReactNode } from 'react';

import * as css from './Chip.css';

export type ChipProps = {
  /** `run` has a dot that blinks. `faint` is an `outline` that is of no use now. */
  readonly tone?: 'plain' | 'outline' | 'faint' | 'wait' | 'run' | 'bad';
  readonly children: ReactNode;
};

/** A word or two about something: its status, its type, a count. */
export const Chip = ({ tone = 'plain', children }: ChipProps) => (
  <span className={css.tones[tone]}>
    {tone === 'run' && <span className={css.dot} />}
    {children}
  </span>
);
