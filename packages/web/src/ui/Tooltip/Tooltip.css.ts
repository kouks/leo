import { style } from '@vanilla-extract/css';

import { theme } from '@/theme/Theme.css';

const { colour, radius, shadow } = theme;

export const root = style({
  maxWidth: 240,
  padding: '4px 8px',
  borderRadius: radius.control,
  background: colour.ink,
  color: colour.onInk,
  fontSize: 12,
  lineHeight: '16px',
  boxShadow: shadow.lift,
});
