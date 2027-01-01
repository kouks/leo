import { style, styleVariants } from '@vanilla-extract/css';

import { pulsing } from '@/jobs/Pulse.css';
import { theme } from '@/theme/Theme.css';

const { colour, duration } = theme;

/** Too narrow for every name: only the step the job is in keeps its own. */
const CRAMPED = '(max-width: 600px)';

export const frame = style({ containerType: 'inline-size' });

export const rail = style({
  display: 'grid',
  gridAutoFlow: 'column',
  gridAutoColumns: 'minmax(0, 1fr)',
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

/** Hidden from sight and not from screen readers. */
export const name = style({
  whiteSpace: 'nowrap',
  '@container': {
    [CRAMPED]: {
      selectors: {
        'li:not([aria-current]) > &': {
          position: 'absolute',
          width: 1,
          height: 1,
          overflow: 'hidden',
          clipPath: 'inset(50%)',
        },
        // The last name would leave the page to the right.
        'li:last-child > &': { alignSelf: 'end' },
      },
    },
  },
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
