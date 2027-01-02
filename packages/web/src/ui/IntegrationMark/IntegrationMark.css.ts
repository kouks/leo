import { style, styleVariants } from '@vanilla-extract/css';

import { theme } from '@/theme/Theme.css';

const { colour, duration, font } = theme;

const base = style({
  flex: 'none',
  display: 'grid',
  placeItems: 'center',
  borderRadius: '50%',
  background: colour.fill,
  color: colour.ink2,
  fill: 'currentColor',
  transition: `background-color ${duration.press}`,
});

export const sizes = styleVariants({
  small: [base, { width: 20, height: 20, font: `500 11px/1 ${font.sans}` }],
  large: [base, { width: 28, height: 28, font: `500 14px/1 ${font.sans}` }],
});

export const mark = style({ width: '60%', height: '60%' });
