import { style, styleVariants } from '@vanilla-extract/css';

import { pulsing } from '@/jobs/Pulse.css';
import { theme } from '@/theme/Theme.css';

const { colour, duration } = theme;

/** Room around the dots, so the pulse isn't cut off. */
export const scroller = style({ margin: -8, padding: 8, overflowX: 'auto' });

export const rail = style({
  display: 'grid',
  gridAutoFlow: 'column',
  gridAutoColumns: 'minmax(0, 1fr)',
  minWidth: 600,
});

/** A dot and its name, with a line to the next one. */
const stop = style({
  position: 'relative',
  display: 'flex',
  flexDirection: 'column',
  gap: 8,
  paddingRight: 10,
  fontSize: 13,
  lineHeight: '18px',
  color: colour.ink3,
  selectors: {
    '&::before': {
      content: '',
      position: 'absolute',
      top: 5,
      left: 0,
      right: 0,
      height: 1,
      background: colour.line2,
    },
    '&:last-child::before': { display: 'none' },
  },
});

const current = style([stop, { color: colour.ink, fontWeight: 500 }]);

export const stops = styleVariants({
  done: [stop, { color: colour.ink2, selectors: { '&::before': { background: colour.ink } } }],
  now: [current],
  wait: [current],
  held: [current],
  ahead: [stop],
});

const dot = style({
  position: 'relative',
  width: 11,
  height: 11,
  borderRadius: '50%',
  background: colour.ground,
  transition: `background-color ${duration.enter}, box-shadow ${duration.enter}`,
});

export const dots = styleVariants({
  done: [dot, { background: colour.ink }],
  now: [dot, pulsing, { background: colour.go }],
  wait: [dot, { background: colour.waitSoft, boxShadow: `inset 0 0 0 2px ${colour.waitLine}` }],
  held: [dot, { boxShadow: `inset 0 0 0 2px ${colour.ink}` }],
  ahead: [dot, { boxShadow: `inset 0 0 0 1.5px ${colour.line2}` }],
});
