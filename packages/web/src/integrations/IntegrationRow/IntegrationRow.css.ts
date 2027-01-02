import { style, styleVariants } from '@vanilla-extract/css';

import { text } from '@/theme/text';
import { theme } from '@/theme/Theme.css';

import { COLUMNS, WIDE } from '../columns';

export const root = style({ borderBottom: `1px solid ${theme.colour.line}` });

/** One line where there is room. Without that, what it provides goes under its name. */
export const row = style({
  display: 'grid',
  gridTemplateColumns: 'minmax(0, 1fr) auto',
  alignItems: 'center',
  gap: '8px 12px',
  minHeight: 60,
  padding: '12px 16px 12px 24px',
  '@container': { [WIDE]: { gridTemplateColumns: COLUMNS, padding: '8px 16px 8px 24px' } },
});

export const name = style({
  ...text.heading,
  display: 'flex',
  alignItems: 'center',
  gap: 10,
  fontSize: 15,
});

const group = style({ display: 'flex', gap: 8, gridColumn: '1 / -1' });

const inColumn = (gridColumn: number) => [
  group,
  { '@container': { [WIDE]: { gridColumn, gridRow: 1 } } },
];
export const groups = styleVariants({
  inputs: inColumn(2),
  tools: inColumn(3),
  actions: inColumn(4),
});

/** The columns have it on top where there are any. */
export const label = style({
  ...text.label,
  flex: 'none',
  width: 52,
  lineHeight: '22px',
  '@container': { [WIDE]: { display: 'none' } },
});

export const chips = style({ display: 'flex', flexWrap: 'wrap', gap: 6 });

export const end = style({
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'flex-end',
  gap: 8,
  gridRow: 1,
  gridColumn: 2,
  '@container': { [WIDE]: { gridColumn: 5 } },
});

export const problem = style({
  gridColumn: '1 / -1',
  fontSize: 13,
  color: theme.colour.bad,
  selectors: { '&:empty': { display: 'none' } },
});
