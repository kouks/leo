import { style } from '@vanilla-extract/css';

import { ring } from '@/theme/ring';
import { theme } from '@/theme/Theme.css';

const { colour, duration, font, radius } = theme;

export const root = style({
  display: 'flex',
  alignItems: 'center',
  gap: 10,
  width: '100%',
  minHeight: 36,
  padding: '6px 8px',
  border: 0,
  borderRadius: radius.control,
  background: 'none',
  font: `400 14px/20px ${font.sans}`,
  color: 'inherit',
  textAlign: 'left',
  cursor: 'pointer',
  transition: `background ${duration.press}`,
  selectors: {
    '&[data-hovered]': { background: colour.fill },
    '&[data-selected]': { background: colour.fill, fontWeight: 500 },
    '&[data-focus-visible]': { ...ring, outlineOffset: -2 },
  },
});
