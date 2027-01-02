import { style, styleVariants } from '@vanilla-extract/css';

import { pulsing } from '@/jobs/Pulse.css';
import { ring } from '@/theme/ring';
import { theme } from '@/theme/Theme.css';

const { colour, duration, ease } = theme;

/** Any cell of the table, its header's too. */
export const cell = style({
  height: 40,
  padding: '0 8px',
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
  textAlign: 'left',
  fontWeight: 400,
  fontSize: 13,
  transition: `background-color ${duration.press}`,
  selectors: {
    '&:first-child': { paddingLeft: 24 },
    '&:last-child': { paddingRight: 24, textAlign: 'right' },
  },
});

/** The link inside covers the row, so the whole row opens the job. */
export const row = style({ position: 'relative' });

const inRow = style([cell, { selectors: { [`${row}:hover > &`]: { background: colour.fill } } }]);
export const name = style([inRow, { fontWeight: 500, fontSize: 14 }]);
export const meta = style([inRow, { color: colour.ink3 }]);

export const link = style({
  color: 'inherit',
  textDecoration: 'none',
  selectors: {
    '&::after': { content: '', position: 'absolute', inset: 0, zIndex: 2 },
    '&:focus-visible': { outline: 'none' },
    '&:focus-visible::after': { ...ring, outlineOffset: -2 },
  },
});
export const number = style({
  display: 'inline-block',
  width: 30,
  textIndent: 0,
  fontWeight: 400,
  fontSize: 13,
  color: colour.ink3,
});

/** The row of a job that is over steps back: its words and the steps it passed are grey. */
export const over = style([row, { color: colour.ink3 }]);

/** How the job ended, before the time. */
export const ending = style({ marginRight: 4 });

/** A step's cell: a dot, with half a line on either side of it. */
const track = style([
  inRow,
  {
    position: 'relative',
    padding: 0,
    overflow: 'visible',
    selectors: {
      '&::before, &::after': {
        content: '',
        position: 'absolute',
        top: '50%',
        height: 1,
        background: colour.line2,
        transition: `background-color ${duration.enter}`,
      },
      '&::before': { left: 0, right: '50%' },
      '&::after': { left: '50%', right: 0 },
      'th + td + &::before': { display: 'none' },
      '&:nth-last-child(2)::after': { display: 'none' },
    },
  },
]);

const reached = style([
  track,
  {
    selectors: {
      '&::before': { background: colour.ink },
      [`${over} > &::before`]: { background: colour.line2 },
    },
  },
]);

export const tracks = styleVariants({
  done: [
    reached,
    {
      selectors: {
        '&::after': { background: colour.ink },
        [`${over} > &::after`]: { background: colour.line2 },
      },
    },
  ],
  now: [reached],
  wait: [reached],
  held: [reached],
  failed: [reached],
  ahead: [track],
});

const dot = style({
  position: 'absolute',
  zIndex: 1,
  left: '50%',
  top: '50%',
  width: 9,
  height: 9,
  margin: -4.5,
  borderRadius: '50%',
  background: colour.ground,
  transition: `background-color ${duration.enter}, box-shadow ${duration.enter}, transform ${duration.move} ${ease.out}`,
});

export const dots = styleVariants({
  done: [
    dot,
    {
      background: colour.ink,
      transform: 'scale(.78)',
      selectors: { [`${over} > * > &`]: { background: colour.line2 } },
    },
  ],
  now: [dot, pulsing, { background: colour.go, transform: 'scale(1.3)' }],
  wait: [
    dot,
    {
      background: colour.waitSoft,
      boxShadow: `inset 0 0 0 2px ${colour.waitLine}`,
      transform: 'scale(1.45)',
    },
  ],
  held: [dot, { boxShadow: `inset 0 0 0 2px ${colour.ink}`, transform: 'scale(1.3)' }],
  failed: [
    dot,
    {
      background: colour.badSoft,
      boxShadow: `inset 0 0 0 2px ${colour.bad}`,
      transform: 'scale(1.3)',
    },
  ],
  ahead: [dot, { boxShadow: `inset 0 0 0 1.5px ${colour.line2}` }],
});
