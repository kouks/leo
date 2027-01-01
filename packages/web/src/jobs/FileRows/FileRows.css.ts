import { globalStyle, style } from '@vanilla-extract/css';

import { ring } from '@/theme/ring';
import { text } from '@/theme/text';
import { theme } from '@/theme/Theme.css';

const { colour, duration, ease, font, radius } = theme;

/** How far a row's ground reaches past its words. */
const BLEED = 8;

export const words = style(text.meta);

export const row = style({
  display: 'flex',
  alignItems: 'center',
  gap: 10,
  width: `calc(100% + ${2 * BLEED}px)`,
  minHeight: 32,
  margin: `0 -${BLEED}px`,
  padding: `4px ${BLEED}px`,
  border: 0,
  borderRadius: radius.control,
  background: 'none',
  font: `400 14px/20px ${font.sans}`,
  color: 'inherit',
  textAlign: 'left',
  cursor: 'pointer',
  transition: `background-color ${duration.press}`,
  selectors: {
    '&[data-hovered]': { background: colour.hover },
    '&[data-focus-visible]': { ...ring, outlineOffset: -2 },
  },
});

export const path = style({ minWidth: 0, overflowWrap: 'anywhere', color: colour.ink });
export const counts = style({
  ...text.meta,
  flex: 'none',
  marginLeft: 'auto',
  whiteSpace: 'nowrap',
});

globalStyle(`${row} > svg`, {
  color: colour.ink3,
  transition: `rotate ${duration.enter} ${ease.out}, color ${duration.press}`,
});
globalStyle(`${row}[data-hovered] > svg`, { color: colour.ink });
globalStyle(`${row}[aria-expanded="true"] > svg`, { rotate: '180deg' });

export const diff = style({ margin: '4px 0 8px' });
