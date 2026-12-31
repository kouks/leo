import { style } from '@vanilla-extract/css';

import { cell } from '@/jobs/StageRow/StageRow.css';
import { text } from '@/theme/text';

export const scroller = style({ overflowX: 'auto' });

export const table = style({
  width: '100%',
  borderCollapse: 'separate',
  borderSpacing: 0,
  tableLayout: 'fixed',
});

const head = style([cell, { height: 44, verticalAlign: 'bottom' }]);
export const title = style([head, { ...text.heading, paddingBottom: 7 }]);
export const stage = style([
  head,
  { ...text.label, paddingBottom: 10, overflow: 'visible', textAlign: 'center' },
]);
export const end = style([head, { ...text.label, paddingBottom: 10 }]);
