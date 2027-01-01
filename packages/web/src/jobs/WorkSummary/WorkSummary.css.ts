import { style } from '@vanilla-extract/css';

import { theme } from '@/theme/Theme.css';

const { colour } = theme;

export const root = style({ maxWidth: 720, margin: 0 });

/** The name stands beside its part, or above it where there is no room. */
export const part = style({
  display: 'flex',
  flexWrap: 'wrap',
  gap: '2px 16px',
  padding: '8px 0',
  borderBottom: `1px solid ${colour.line}`,
});

export const name = style({ flex: 'none', width: 128, fontWeight: 500 });

export const content = style({ flex: '1 1 240px', minWidth: 0, margin: 0, color: colour.ink2 });

/** The first row of files stands level with the name. */
export const files = style([content, { marginTop: -6, marginBottom: -6 }]);
