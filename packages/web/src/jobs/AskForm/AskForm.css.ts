import { style } from '@vanilla-extract/css';

import { text } from '@/theme/text';
import { theme } from '@/theme/Theme.css';

const { colour, radius } = theme;

export const code = style({
  ...text.mono,
  maxWidth: 560,
  padding: '7px 12px',
  border: `1px solid ${colour.line}`,
  borderRadius: radius.control,
  background: colour.ground,
  lineHeight: '20px',
  overflowWrap: 'anywhere',
  whiteSpace: 'pre-wrap',
});

export const reason = style({ maxWidth: '68ch', color: colour.ink2 });

export const hints = style({
  display: 'grid',
  gridTemplateColumns: 'fit-content(40%) 1fr',
  gap: '4px 16px',
  maxWidth: '68ch',
  margin: 0,
});
export const choice = style({ fontWeight: 500 });
export const hint = style({ margin: 0, color: colour.ink2 });

export const note = style({ maxWidth: 560 });

export const answers = style({ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8 });
