import { createVar, fallbackVar, style, styleVariants } from '@vanilla-extract/css';

import { REDUCED_MOTION } from '@/theme/motion';
import { theme } from '@/theme/Theme.css';

const { colour, duration, ease, font, radius } = theme;

const HOVERED = '&[data-hovered]:not([aria-disabled])';
const PRESSED = '&[data-pressed]:not([aria-disabled], [aria-expanded])';

/** The ground of a button under the pointer, for a part of the page that has a tint. */
export const hoverGround = createVar();

const base = style({
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  gap: 6,
  minHeight: 32,
  padding: '0 12px',
  border: `1px solid ${colour.line2}`,
  borderRadius: radius.control,
  background: colour.ground,
  color: colour.ink,
  font: `500 13px/18px ${font.sans}`,
  textDecoration: 'none',
  whiteSpace: 'nowrap',
  cursor: 'pointer',
  transition: `background-color ${duration.press}, border-color ${duration.press}, color ${duration.press}, transform ${duration.press} ${ease.out}`,
  selectors: {
    [HOVERED]: { borderColor: colour.ink3, background: fallbackVar(hoverGround, colour.fill) },
    [PRESSED]: { transform: 'scale(.97)' },
    /** Its menu is open. */
    '&[aria-expanded="true"]': { background: colour.fill },
    '&[aria-disabled], &[data-disabled]': { opacity: 0.45, cursor: 'not-allowed' },
  },
  '@media': { [REDUCED_MOTION]: { selectors: { [PRESSED]: { transform: 'none' } } } },
});

export const variants = styleVariants({
  default: [base],
  primary: [
    base,
    {
      borderColor: colour.ink,
      background: colour.ink,
      color: colour.onInk,
      selectors: { [HOVERED]: { borderColor: colour.inkHover, background: colour.inkHover } },
    },
  ],
  quiet: [
    base,
    {
      borderColor: 'transparent',
      background: 'none',
      color: colour.ink2,
      selectors: { [HOVERED]: { borderColor: 'transparent', color: colour.ink } },
    },
  ],
  /** The second step of something that can't be undone: "Stop job" after "Stop". */
  danger: [
    base,
    {
      borderColor: colour.bad,
      color: colour.bad,
      selectors: { [HOVERED]: { borderColor: colour.bad, background: colour.badSoft } },
    },
  ],
  onInk: [
    base,
    {
      borderColor: colour.onInkLine,
      background: 'none',
      color: colour.onInk,
      selectors: {
        [HOVERED]: { borderColor: colour.onInkLine, background: colour.onInkHover },
        '&:focus-visible': { outlineColor: colour.onInk, outlineOffset: 0 },
      },
    },
  ],
});

export const iconOnly = style({ width: 32, padding: 0 });
