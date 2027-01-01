import { style } from '@vanilla-extract/css';

import { text } from '@/theme/text';
import { theme } from '@/theme/Theme.css';

const { colour } = theme;

export const root = style({
  ...text.label,
  display: 'flex',
  flexDirection: 'column',
  gap: 8,
  padding: 8,
  color: colour.ink2,
  fontWeight: 400,
  fontVariantNumeric: 'tabular-nums',
});

export const meter = style({
  height: 4,
  borderRadius: 2,
  background: colour.line2,
  overflow: 'hidden',
});

export const fill = style({ height: '100%', background: colour.ink });
