import { style } from '@vanilla-extract/css';

import { NARROW } from '@/theme/narrow';
import { theme } from '@/theme/Theme.css';

const LINE = `1px solid ${theme.colour.line}`;

/** A screen's content with something beside it, which goes under it in a narrow window. */
export const body = style({
  flex: 1,
  display: 'grid',
  gridTemplateColumns: 'minmax(0, 1fr) 288px',
  '@media': { [NARROW]: { gridTemplateColumns: 'minmax(0, 1fr)', alignContent: 'start' } },
});

export const main = style({ minWidth: 0 });

export const side = style({
  borderLeft: LINE,
  '@media': { [NARROW]: { borderLeft: 0, borderTop: LINE } },
});
