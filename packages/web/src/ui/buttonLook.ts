import type { ReactNode } from 'react';

import * as css from './Button/Button.css';
import type { IconName } from './iconPaths';

type Content =
  | { readonly children: ReactNode; readonly icon?: IconName; readonly label?: never }
  /** An icon alone says what it does in `label`. */
  | { readonly icon: IconName; readonly label: string; readonly children?: never };

/** What a button and a link that looks like one share. */
export type ButtonLook = Content & {
  /** `onInk` is for a toast, which is dark. */
  readonly variant?: 'primary' | 'default' | 'quiet' | 'danger' | 'onInk';
};

export const buttonLook = ({ variant = 'default', label }: ButtonLook) =>
  label === undefined
    ? { className: css.variants[variant] }
    : { className: `${css.variants[variant]} ${css.iconOnly}`, 'aria-label': label };
