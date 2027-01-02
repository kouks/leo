import { style } from '@vanilla-extract/css';

import { text } from '@/theme/text';
import { theme } from '@/theme/Theme.css';

export const asks = style({
  paddingBottom: 6,
  borderBottom: `1px solid ${theme.colour.line}`,
  background: theme.colour.waitTint,
});

export const heading = style({ ...text.heading, padding: '12px 24px 8px' });
export const none = style({ ...text.meta, padding: '20px 24px' });
