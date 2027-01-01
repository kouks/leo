import type { ReactNode } from 'react';
import { ToggleButton } from 'react-aria-components';

import * as css from './PickRow.css';

export type PickRowProps = {
  readonly isPicked: boolean;
  readonly onPick: () => void;
  readonly children: ReactNode;
};

/** One of a few rows of which one is picked, to show more about it. */
export const PickRow = ({ isPicked, onPick, children }: PickRowProps) => (
  <ToggleButton className={css.root} isSelected={isPicked} onChange={onPick}>
    {children}
  </ToggleButton>
);
