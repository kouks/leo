import type { ReactNode } from 'react';

import * as css from './Fold.css';

export type FoldProps = {
  readonly isOpen: boolean;
  /** Stays as it is while the fold is shut, and nobody can reach it. */
  readonly children: ReactNode;
};

/** Gives its content room on the page, and takes the room back. */
export const Fold = ({ isOpen, children }: FoldProps) => (
  <div className={isOpen ? css.open : css.shut} inert={!isOpen}>
    <div className={css.content}>{children}</div>
  </div>
);
