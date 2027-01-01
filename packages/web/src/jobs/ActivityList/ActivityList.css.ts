import { style } from '@vanilla-extract/css';

import { enter } from '@/theme/Enter.css';
import { text as type } from '@/theme/text';
import { theme } from '@/theme/Theme.css';

export const root = style({ padding: '2px 24px 16px' });

export const line = style({
  display: 'flex',
  gap: 14,
  padding: '10px 0',
  borderBottom: `1px solid ${theme.colour.line}`,
});
export const newLine = style([line, enter]);

export const time = style({ ...type.meta, flex: 'none', width: 44 });
export const text = style({ minWidth: 0, overflowWrap: 'anywhere' });
