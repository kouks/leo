import { style } from '@vanilla-extract/css';

import { text } from '@/theme/text';

export const part = style({
  display: 'flex',
  flexDirection: 'column',
  gap: 6,
  paddingBottom: 14,
});

export const label = style(text.label);
