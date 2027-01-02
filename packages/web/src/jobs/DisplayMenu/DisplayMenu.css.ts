import { style } from '@vanilla-extract/css';

import { text } from '@/theme/text';
import { theme } from '@/theme/Theme.css';

const part = style({
  padding: '4px 8px',
  selectors: { '& + &': { borderTop: `1px solid ${theme.colour.line}` } },
});

export const root = style({ width: 292, maxWidth: '100%', outline: 'none' });
export const settings = style([part]);
export const columns = style([part, { paddingBottom: 8 }]);
export const heading = style({ ...text.label, padding: '4px 0 8px' });
