import { style, styleVariants } from '@vanilla-extract/css';

import { text as type } from '@/theme/text';
import { theme } from '@/theme/Theme.css';

const { colour, font, radius } = theme;

export const root = style({
  overflowX: 'auto',
  padding: '8px 0',
  border: `1px solid ${colour.line}`,
  borderRadius: radius.control,
  background: colour.ground,
});

export const reason = style({ ...type.meta, padding: '8px 0' });

/** As wide as its longest line, so that the tints go all the way. */
export const table = style({
  minWidth: '100%',
  borderCollapse: 'collapse',
  font: `400 13px/20px ${font.mono}`,
});

/** A line between two parts of the file. */
export const hunk = style({
  selectors: { '& + &': { borderTop: `1px solid ${colour.line}` } },
});

export const lines = styleVariants({
  context: {},
  add: { background: colour.goSoft },
  delete: { background: colour.badSoft },
});

/** Left out when the owner selects lines to copy. */
export const number = style({
  padding: '0 12px',
  color: colour.ink2,
  whiteSpace: 'nowrap',
  userSelect: 'none',
});

export const text = style({ width: '100%', padding: '0 12px 0 0', whiteSpace: 'pre', tabSize: 4 });
