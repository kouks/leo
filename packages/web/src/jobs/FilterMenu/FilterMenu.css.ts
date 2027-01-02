import { style } from '@vanilla-extract/css';

import { text } from '@/theme/text';
import { theme } from '@/theme/Theme.css';
import { input } from '@/ui/Field/Field.css';
import { item } from '@/ui/Select/Select.css';

const { colour } = theme;

export const root = style({ width: 240, maxWidth: '100%', outline: 'none' });

/** It keeps the focus while the arrow keys move in the list. */
export const find = style([
  input,
  {
    borderColor: 'transparent',
    background: colour.fill,
    selectors: {
      '&:focus': { outline: 'none', borderColor: colour.go },
      '&::-webkit-search-cancel-button': { display: 'none' },
    },
  },
]);

export const heading = style({ ...text.label, padding: '12px 8px 4px' });
export const row = style([
  item,
  { minHeight: 36, selectors: { '&[aria-expanded="true"]': { background: colour.fill } } },
]);
export const count = style(text.meta);
/** It points at the second list. */
export const next = style({ display: 'flex', color: colour.ink3 });
export const properties = style({
  selectors: {
    '* + &': { marginTop: 4, paddingTop: 4, borderTop: `1px solid ${colour.line}` },
  },
});
export const none = style({ ...text.meta, padding: '12px 8px' });
