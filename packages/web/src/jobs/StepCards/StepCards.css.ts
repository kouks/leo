import { globalStyle, style, styleVariants } from '@vanilla-extract/css';

import { pulsing } from '@/jobs/Pulse.css';
import { canvas } from '@/theme/canvas';
import { text } from '@/theme/text';
import { theme } from '@/theme/Theme.css';

const { colour, duration, ease, font, radius, shadow } = theme;

/** Room in a card for its badge beside the name. */
const WIDE = '(min-width: 150px)';
const GAP = 16;
const BORDER = 1;

/** When the cards don't fit, it scrolls. The cards are placed from its edge. */
export const scroller = style({
  ...canvas,
  position: 'relative',
  overflowX: 'auto',
  padding: '20px 24px',
  borderBottom: `1px solid ${colour.line}`,
  selectors: { '&:focus-visible': { outlineOffset: -2 } },
});

export const row = style({
  display: 'flex',
  gap: GAP,
  width: 'max-content',
  minWidth: '100%',
});

const card = style({
  position: 'relative',
  flex: '1 1 0',
  minWidth: 104,
  maxWidth: 260,
  containerType: 'inline-size',
  border: `${BORDER}px solid ${colour.line2}`,
  borderRadius: radius.card,
  background: colour.ground,
  boxShadow: shadow.card,
  transition: `border-color ${duration.press}, box-shadow ${duration.enter} ${ease.out}`,
  selectors: {
    // The line from the card before it.
    '& + &::before': {
      content: '',
      position: 'absolute',
      top: '50%',
      right: '100%',
      width: GAP,
      height: 1.5,
      marginRight: BORDER,
      background: colour.edge,
    },
  },
});

const ringed = (ring: string) => ({ borderColor: ring, boxShadow: `0 0 0 1px ${ring}` });

export const cards = styleVariants({
  done: [card],
  now: [card, ringed(colour.go)],
  wait: [card, { ...ringed(colour.waitLine), background: colour.waitTint }],
  held: [card, ringed(colour.ink)],
  ahead: [
    card,
    {
      borderColor: colour.line,
      background: colour.canvas,
      boxShadow: 'none',
      selectors: { [`${card} + &::before`]: { background: colour.line2 } },
    },
  ],
});

const LIT = {
  borderColor: colour.ink,
  boxShadow: `0 0 0 1px ${colour.ink}, ${shadow.lit}`,
} as const;

/** After the states, whose border and shadow it takes over. */
export const lit = style(LIT);

export const content = style({
  display: 'flex',
  flexDirection: 'column',
  gap: 8,
  height: '100%',
  padding: '10px 12px',
  '@container': {
    [WIDE]: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingRight: 48 },
  },
});

/** All of a card whose step has run. */
export const button = style([
  content,
  {
    width: '100%',
    border: 0,
    borderRadius: radius.card,
    background: 'none',
    font: 'inherit',
    color: 'inherit',
    textAlign: 'left',
    cursor: 'pointer',
  },
]);
globalStyle(`${card}:has(> ${button}[data-hovered])`, LIT);

export const words = style({
  display: 'flex',
  flexDirection: 'column',
  minWidth: 0,
  overflowWrap: 'anywhere',
});

const name = style({ font: `500 13px/18px ${font.sans}` });
export const names = styleVariants({
  done: [name],
  now: [name],
  wait: [name],
  held: [name],
  ahead: [name, { fontWeight: 400, color: colour.ink2 }],
});
export const about = style({ font: `400 12px/16px ${font.sans}`, color: colour.ink3 });

export const mark = style({
  ...text.label,
  position: 'absolute',
  top: 16,
  right: 12,
  display: 'flex',
  alignItems: 'center',
  gap: 6,
  height: 16,
  '@container': { [WIDE]: { top: '50%', marginTop: -8 } },
});

const dot = style({ width: 9, height: 9, borderRadius: '50%' });
export const dots = styleVariants({
  now: [dot, pulsing],
  wait: [dot, { background: colour.waitSoft, boxShadow: `inset 0 0 0 2px ${colour.waitLine}` }],
  held: [dot, { background: colour.ground, boxShadow: `inset 0 0 0 2px ${colour.ink}` }],
});
