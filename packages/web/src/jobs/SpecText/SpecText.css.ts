import { style } from '@vanilla-extract/css';

import { text } from '@/theme/text';
import { theme } from '@/theme/Theme.css';

export const root = style({
  display: 'flex',
  flexDirection: 'column',
  gap: 8,
  maxWidth: '68ch',
});

export const heading = style({ marginTop: 6, fontWeight: 500 });

/** Long lines scroll in the box. */
export const code = style({
  ...text.mono,
  overflowX: 'auto',
  margin: 0,
  padding: '10px 12px',
  borderRadius: theme.radius.control,
  background: theme.colour.fill,
});

export const points = style({ display: 'flex', flexDirection: 'column', gap: 2 });

export const point = style({
  position: 'relative',
  paddingLeft: 14,
  overflowWrap: 'anywhere',
  '::before': {
    content: '',
    position: 'absolute',
    top: 8,
    left: 0,
    width: 4,
    height: 4,
    borderRadius: '50%',
    background: 'currentColor',
  },
});
