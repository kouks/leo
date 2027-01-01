import { style } from '@vanilla-extract/css';

import { text } from '@/theme/text';
import { theme } from '@/theme/Theme.css';

const { colour } = theme;

export const root = style({ minWidth: 0 });

const group = style({
  display: 'flex',
  flexDirection: 'column',
  gap: 6,
  padding: '20px 24px',
});
export const facts = style([group, { margin: 0 }]);
export const inputs = style([
  group,
  { borderTop: `1px solid ${colour.line}`, overflowWrap: 'anywhere' },
]);

export const fact = style({ display: 'flex', justifyContent: 'space-between', gap: 12 });
export const name = style({ color: colour.ink3 });
export const value = style({ margin: 0, textAlign: 'right' });
export const heading = style(text.label);
