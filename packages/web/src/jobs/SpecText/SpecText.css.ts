import { style } from '@vanilla-extract/css';

import { theme } from '@/theme/Theme.css';

export const root = style({
  display: 'flex',
  flexDirection: 'column',
  gap: 14,
  maxWidth: '70ch',
  padding: '16px 24px',
});

export const point = style({
  padding: '10px 0',
  borderBottom: `1px solid ${theme.colour.line}`,
});
