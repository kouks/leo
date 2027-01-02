import { style } from '@vanilla-extract/css';

import { text } from '@/theme/text';
import { theme } from '@/theme/Theme.css';
import { item } from '@/ui/Select/Select.css';

const { colour, duration } = theme;

export const root = style({ width: 220, maxWidth: '100%', outline: 'none' });

export const choice = style([item, { justifyContent: 'start', gap: 10, minHeight: 36 }]);

export const box = style({
  flex: 'none',
  display: 'grid',
  placeItems: 'center',
  width: 16,
  height: 16,
  border: `1px solid ${colour.ink3}`,
  borderRadius: 4,
  color: 'transparent',
  transition: `background-color ${duration.press}, color ${duration.press}`,
  selectors: {
    [`${choice}[data-selected] &`]: {
      borderColor: colour.ink,
      background: colour.ink,
      color: colour.onInk,
    },
  },
});

export const label = style({ minWidth: 0, overflowWrap: 'anywhere' });
/** How many jobs, at the end of a row. */
export const count = style({ ...text.meta, marginLeft: 'auto' });
