import { style } from '@vanilla-extract/css';

import { theme } from '@/theme/Theme.css';

const { colour, duration, font } = theme;

export const root = style({ display: 'flex', flexWrap: 'wrap', gap: 6 });

export const toggle = style({
  height: 26,
  padding: '0 10px',
  border: `1px solid ${colour.line2}`,
  borderRadius: 13,
  background: 'none',
  color: colour.ink3,
  font: `500 12px/1 ${font.sans}`,
  cursor: 'pointer',
  transition: `background-color ${duration.press}, border-color ${duration.press}, color ${duration.press}`,
  selectors: {
    '&[data-hovered]': { borderColor: colour.ink3, color: colour.ink },
    '&[data-selected]': { borderColor: colour.ink3, background: colour.fill, color: colour.ink },
  },
});
