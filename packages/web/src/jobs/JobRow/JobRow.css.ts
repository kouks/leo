import { type StyleRule, style, styleVariants } from '@vanilla-extract/css';

import * as row from '@/jobs/StageRow/StageRow.css';
import { NARROW } from '@/theme/narrow';

// Only the last change is at the end of the row, whatever column is the last.
const atStart: StyleRule = { selectors: { '&:last-child': { textAlign: 'left' } } };
const notOnPhone: StyleRule = { '@media': { [NARROW]: { display: 'none' } } };

/** The job's own column. Each width is a share: a wider table gives all columns more. */
export const job = style({ width: 240, ...atStart, '@media': { [NARROW]: { width: 'auto' } } });

/** The other columns, their heads too. */
export const columns = styleVariants({
  source: { width: 100, ...atStart, ...notOnPhone },
  template: { width: 160, ...atStart, ...notOnPhone },
  step: {
    width: 200,
    ...atStart,
    '@media': { [NARROW]: { width: 120, padding: '10px 8px', whiteSpace: 'normal' } },
  },
  rounds: { width: 80, ...atStart, ...notOnPhone },
  usage: { width: 100, ...atStart, ...notOnPhone },
  started: { width: 104, ...atStart, ...notOnPhone },
  changed: { width: 90 },
} satisfies Record<string, StyleRule>);

/** On a phone a long name goes on below itself, beside the job's number. */
export const name = style([
  row.name,
  job,
  {
    '@media': {
      [NARROW]: {
        padding: '10px 8px',
        whiteSpace: 'normal',
        textIndent: -30,
        selectors: { '&:first-child': { paddingLeft: 54 } },
      },
    },
  },
]);
