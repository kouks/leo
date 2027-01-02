import { style } from '@vanilla-extract/css';

import { cell } from '@/jobs/StageRow/StageRow.css';
import { text } from '@/theme/text';
import { theme } from '@/theme/Theme.css';

export const scroller = style({ overflowX: 'auto' });
/** A table among others, with a line under it. */
export const group = style([scroller, { borderBottom: `1px solid ${theme.colour.line}` }]);

export const table = style({
  width: '100%',
  borderCollapse: 'separate',
  borderSpacing: 0,
  tableLayout: 'fixed',
});

const head = style([cell, { height: 44, verticalAlign: 'bottom' }]);
export const title = style([head, { ...text.heading, paddingBottom: 7 }]);
/** How many jobs, after the title. */
export const count = style({
  ...text.meta,
  fontFamily: theme.font.sans,
  lineHeight: '18px',
  marginLeft: 2,
});
export const stage = style([
  head,
  { ...text.label, paddingBottom: 10, overflow: 'visible', textAlign: 'center' },
]);
export const end = style([head, { ...text.label, paddingBottom: 10 }]);
