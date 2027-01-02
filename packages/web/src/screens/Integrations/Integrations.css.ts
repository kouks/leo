import { style } from '@vanilla-extract/css';

import { COLUMNS, WIDE } from '@/integrations/columns';
import { text } from '@/theme/text';
import { theme } from '@/theme/Theme.css';

export const root = style({ containerType: 'inline-size' });

export const head = style({
  ...text.label,
  display: 'none',
  '@container': {
    [WIDE]: {
      display: 'grid',
      gridTemplateColumns: COLUMNS,
      alignItems: 'center',
      gap: 12,
      minHeight: 36,
      padding: '8px 16px 8px 24px',
      borderBottom: `1px solid ${theme.colour.line}`,
    },
  },
});
