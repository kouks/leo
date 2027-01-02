import { style } from '@vanilla-extract/css';

import { enter } from '@/theme/Enter.css';
import { theme } from '@/theme/Theme.css';

/** It fills the card, so that the line beside the steps goes all the way down. */
export const root = style({ flex: 1, display: 'flex', flexDirection: 'column' });

/** The line above it is as wide as the screen, and its fields no wider than is good to read. */
export const part = style({
  display: 'grid',
  gridTemplateColumns: 'minmax(0, 640px)',
  gap: 16,
  padding: '20px 24px',
  selectors: { '* + &': { borderTop: `1px solid ${theme.colour.line}` } },
});

const cell = style({ minWidth: 0 });
/** One that takes many has a line of its own. */
const wide = style([cell, { gridColumn: '1 / -1' }]);
export const cells = {
  narrow: { here: cell, arriving: style([cell, enter]) },
  wide: { here: wide, arriving: style([wide, enter]) },
};
