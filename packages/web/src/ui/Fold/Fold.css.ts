import { style } from '@vanilla-extract/css';

import { theme } from '@/theme/Theme.css';

const { duration, ease } = theme;

const MOVE = `grid-template-rows ${duration.move} ${ease.out}`;

export const open = style({
  display: 'grid',
  gridTemplateRows: '1fr',
  transition: `${MOVE}, opacity ${duration.enter}`,
});

/** What is in it goes at once, and the room it had closes. */
export const shut = style({
  display: 'grid',
  gridTemplateRows: '0fr',
  opacity: 0,
  transition: `${MOVE}, opacity ${duration.exit}`,
});

export const content = style({ minHeight: 0, overflow: 'hidden' });
