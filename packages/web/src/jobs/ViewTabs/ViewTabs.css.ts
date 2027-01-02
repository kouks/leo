import { style } from '@vanilla-extract/css';

import { ring } from '@/theme/ring';
import { theme } from '@/theme/Theme.css';

const { colour, duration, ease, font } = theme;

export const root = style({
  overflowX: 'auto',
  padding: '0 12px',
  borderBottom: `1px solid ${colour.line}`,
});
export const list = style({ display: 'flex', alignItems: 'center', gap: 2 });
export const tab = style({ flex: 'none', display: 'flex', alignItems: 'center' });

/** Between Leo's views and the owner's. */
export const firstOwn = style([
  tab,
  {
    '::before': {
      content: '',
      width: 1,
      height: 16,
      margin: '0 8px',
      background: colour.line2,
    },
  },
]);

export const link = style({
  position: 'relative',
  padding: '11px 12px',
  color: colour.ink3,
  font: `500 13px/18px ${font.sans}`,
  textDecoration: 'none',
  whiteSpace: 'nowrap',
  transition: `color ${duration.press}`,
  selectors: {
    '&[data-hovered], &[aria-current]': { color: colour.ink },
    '&::after': {
      content: '',
      position: 'absolute',
      inset: 'auto 12px 0',
      height: 2,
      background: colour.ink,
      transform: 'scaleX(0)',
      transition: `transform ${duration.exit} ${ease.in}`,
    },
    '&[aria-current]::after': {
      transform: 'none',
      transition: `transform ${duration.enter} ${ease.out}`,
    },
    '&[data-focus-visible]': { ...ring, outlineOffset: -4 },
  },
});

export const count = style({ marginLeft: 3, color: colour.ink3, fontWeight: 400 });
