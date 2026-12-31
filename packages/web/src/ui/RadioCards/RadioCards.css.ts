import { style } from '@vanilla-extract/css';

import { ring } from '@/theme/ring';
import { theme } from '@/theme/Theme.css';
import { root } from '@/ui/Field/Field.css';

const { colour, duration, radius } = theme;

export const cards = style({ display: 'flex', flexWrap: 'wrap', gap: 8 });
export const option = style({ display: 'flex', flex: '1 1 150px', minWidth: 0 });

export const card = style({
  display: 'flex',
  flex: 1,
  alignItems: 'center',
  gap: 10,
  minWidth: 0,
  minHeight: 40,
  padding: '0 12px',
  border: `1px solid ${colour.line2}`,
  borderRadius: radius.control,
  fontWeight: 500,
  cursor: 'pointer',
  transition: `border-color ${duration.press}, background-color ${duration.press}`,
  selectors: {
    '&[data-hovered]': { borderColor: colour.ink3 },
    '&[data-selected]': { borderColor: colour.ink, background: colour.fill },
    '&[data-focus-visible]': ring,
    [`${root}[data-invalid] &`]: { borderColor: colour.bad },
    '&[data-disabled]': { borderColor: colour.line, color: colour.ink3, cursor: 'not-allowed' },
  },
});

export const dot = style({
  display: 'grid',
  placeItems: 'center',
  flex: 'none',
  width: 16,
  height: 16,
  border: `1px solid ${colour.ink3}`,
  borderRadius: '50%',
  background: colour.ground,
  selectors: {
    [`${card}[data-selected] &`]: { borderColor: 'currentcolor' },
    [`${card}[data-selected] &::after`]: {
      content: '',
      width: 8,
      height: 8,
      borderRadius: '50%',
      background: 'currentcolor',
    },
  },
});
