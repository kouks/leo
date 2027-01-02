import { style } from '@vanilla-extract/css';

import { theme } from '@/theme/Theme.css';

export const root = style({ maxWidth: 720, padding: '4px 24px 20px' });

export const fields = style({ display: 'flex', flexWrap: 'wrap', gap: 12 });

/** Level with the controls, under the height of a label. */
export const save = style({ paddingTop: 23 });

export const problem = style({
  fontSize: 13,
  color: theme.colour.bad,
  selectors: { '&:not(:empty)': { marginTop: 10 } },
});
