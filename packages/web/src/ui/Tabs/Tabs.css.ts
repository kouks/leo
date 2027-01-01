import { style } from '@vanilla-extract/css';

import { enter } from '@/theme/Enter.css';
import { ring } from '@/theme/ring';
import { theme } from '@/theme/Theme.css';

const { colour, duration, ease, font } = theme;

export const list = style({
  display: 'flex',
  gap: 2,
  padding: '0 12px',
  borderBottom: `1px solid ${colour.line}`,
  overflowX: 'auto',
});

export const tab = style({
  position: 'relative',
  display: 'flex',
  alignItems: 'center',
  minHeight: 40,
  padding: '0 12px',
  outline: 'none',
  font: `500 13px/18px ${font.sans}`,
  color: colour.ink3,
  whiteSpace: 'nowrap',
  cursor: 'pointer',
  transition: `color ${duration.press}`,
  selectors: {
    '&[data-hovered], &[data-selected]': { color: colour.ink },
    '&[data-focus-visible]': { ...ring, outlineOffset: -4 },
  },
});

/** React Aria starts it where the line was before, and lets it move from there. */
export const line = style({
  position: 'absolute',
  left: 12,
  bottom: 0,
  width: 'calc(100% - 24px)',
  height: 2,
  background: colour.ink,
  transition: `translate ${duration.enter} ${ease.out}, width ${duration.enter} ${ease.out}`,
});

export const panel = style([
  enter,
  { selectors: { '&[data-focus-visible]': { ...ring, outlineOffset: -4 } } },
]);
