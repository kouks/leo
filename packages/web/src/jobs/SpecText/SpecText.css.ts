import { style } from '@vanilla-extract/css';

import { text } from '@/theme/text';
import { theme } from '@/theme/Theme.css';

export const root = style({
  display: 'flex',
  flexDirection: 'column',
  gap: 14,
  maxWidth: '70ch',
  padding: '16px 24px',
});

export const heading = style({ ...text.heading, marginTop: 6 });

/** Long lines scroll in the box. */
export const code = style({
  ...text.mono,
  overflowX: 'auto',
  margin: 0,
  padding: '10px 12px',
  borderRadius: theme.radius.control,
  background: theme.colour.fill,
});

export const point = style({
  padding: '10px 0',
  overflowWrap: 'anywhere',
  borderBottom: `1px solid ${theme.colour.line}`,
});
