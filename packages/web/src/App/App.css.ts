import { style } from '@vanilla-extract/css';

import { enter } from '@/theme/Enter.css';

/** It takes focus when it appears, which needs no ring: nobody tabbed to it. */
export const screen = style({
  flex: 1,
  minWidth: 0,
  display: 'flex',
  flexDirection: 'column',
  outline: 'none',
});

export const entering = style([screen, enter]);
