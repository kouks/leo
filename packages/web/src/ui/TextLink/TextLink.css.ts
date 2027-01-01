import { style } from '@vanilla-extract/css';

import { theme } from '@/theme/Theme.css';

export const root = style({
  // Above the link that covers the row it may stand in.
  position: 'relative',
  zIndex: 3,
  color: 'inherit',
  textDecorationColor: theme.colour.line2,
  textUnderlineOffset: 4,
  transition: `text-decoration-color ${theme.duration.press}`,
  selectors: { '&[data-hovered]': { textDecorationColor: theme.colour.ink } },
});
