import { style } from '@vanilla-extract/css';

import { cell } from '@/jobs/StageRow/StageRow.css';
import { text } from '@/theme/text';

export const scroller = style({ overflowX: 'auto' });

export const table = style({
  width: '100%',
  minWidth: 760,
  borderCollapse: 'separate',
  borderSpacing: 0,
});

export const head = style([cell, text.label]);
