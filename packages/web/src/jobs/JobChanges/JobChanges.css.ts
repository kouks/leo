import { style } from '@vanilla-extract/css';

import { text } from '@/theme/text';

export const words = style({ ...text.meta, padding: '16px 24px' });

export const root = style({
  display: 'flex',
  flexDirection: 'column',
  gap: 10,
  padding: '8px 16px 20px',
});

/** With many files, their list scrolls by itself, and half a row says so. */
export const files = style({ maxHeight: 306, overflowY: 'auto' });

export const path = style({ minWidth: 0, overflowWrap: 'anywhere' });
export const stat = style({ ...text.meta, flex: 'none', marginLeft: 'auto', fontWeight: 400 });

export const cut = style({ ...text.meta, padding: '0 8px' });
export const diff = style({ minWidth: 0, padding: '0 8px' });
