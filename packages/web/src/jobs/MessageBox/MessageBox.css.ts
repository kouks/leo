import { style } from '@vanilla-extract/css';

import { theme } from '@/theme/Theme.css';

export const root = style({
  display: 'flex',
  flexDirection: 'column',
  gap: 10,
  padding: '20px 24px',
  borderBottom: `1px solid ${theme.colour.line}`,
});
export const buttons = style({ display: 'flex', gap: 8 });
