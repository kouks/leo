import { style } from '@vanilla-extract/css';

import { enter } from '@/theme/Enter.css';
import { theme } from '@/theme/Theme.css';

const { colour } = theme;

/** How far down an item its mark is, and the middle of the marks from the left. */
const MARK_TOP = 24;
const SPINE = 14;

export const root = style({ padding: '10px 24px 24px' });

/** A line goes from its mark to the next one's. */
export const item = style({
  position: 'relative',
  selectors: {
    '&:not(:last-child)::before': {
      content: '',
      position: 'absolute',
      top: MARK_TOP,
      bottom: -MARK_TOP,
      left: SPINE - 0.5,
      width: 1,
      background: colour.line2,
    },
  },
});
export const newItem = style([item, enter]);

/** About the job itself: a dot for a mark. */
export const line = style({
  padding: '14px 0 14px 38px',
  '::after': {
    content: '',
    position: 'absolute',
    top: MARK_TOP - 3.5,
    left: SPINE - 3.5,
    width: 7,
    height: 7,
    borderRadius: '50%',
    background: colour.ink3,
    boxShadow: `0 0 0 4px ${colour.ground}`,
  },
});
