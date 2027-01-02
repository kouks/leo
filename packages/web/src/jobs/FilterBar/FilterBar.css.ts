import { style } from '@vanilla-extract/css';

import { theme } from '@/theme/Theme.css';

const line = style({ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 6 });

export const root = style([
  line,
  {
    minHeight: 48,
    padding: '8px 16px 8px 24px',
    borderBottom: `1px solid ${theme.colour.line}`,
  },
]);
export const end = style([line, { marginLeft: 'auto' }]);
