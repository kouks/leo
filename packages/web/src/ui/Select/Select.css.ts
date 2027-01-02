import { style } from '@vanilla-extract/css';

import { ring } from '@/theme/ring';
import { theme } from '@/theme/Theme.css';
import { inline, input } from '@/ui/Field/Field.css';

const { colour, radius } = theme;

export const trigger = style([
  input,
  {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingRight: 8,
    textAlign: 'left',
    cursor: 'pointer',
    selectors: { [`${inline} > &`]: { width: 150 } },
  },
]);

export const value = style({
  minWidth: 0,
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
  selectors: { '&[data-placeholder]': { color: colour.ink3 } },
});

/** A row of any menu. */
export const item = style({
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: 12,
  minHeight: 32,
  padding: '4px 8px',
  borderRadius: radius.control,
  cursor: 'pointer',
  selectors: {
    '&[data-focused]': { outline: 'none', background: colour.fill },
    '&[data-focus-visible]': { ...ring, outlineOffset: -2 },
  },
});
