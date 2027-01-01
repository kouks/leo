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
export const inputs = style([group, { borderTop: `1px solid ${colour.line}` }]);

export const fact = style({
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: 12,
});
export const name = style({ color: colour.ink3 });
export const value = style({ minWidth: 0, margin: 0, textAlign: 'right' });
export const heading = style(text.label);

export const list = style({
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'flex-start',
  gap: 6,
});
export const input = style({ display: 'flex', maxWidth: '100%' });
