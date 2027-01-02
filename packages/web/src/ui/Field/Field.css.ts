import { style } from '@vanilla-extract/css';

import { text } from '@/theme/text';
import { theme } from '@/theme/Theme.css';

const { colour, duration, radius } = theme;

export const root = style({ display: 'flex', flexDirection: 'column', gap: 6, minWidth: 0 });
/** In a line, in place of `root`: the name at the start, the control at the end. */
export const inline = style({
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: 12,
  minHeight: 40,
});
export const label = style({
  ...text.label,
  selectors: { [`${inline} > &`]: { ...text.body, color: colour.ink } },
});
export const note = style(text.meta);
export const error = style({ fontSize: 13, color: colour.bad });

/** What a value is typed into or picked from. */
export const input = style({
  ...text.body,
  width: '100%',
  minHeight: 34,
  padding: '0 10px',
  border: `1px solid ${colour.line2}`,
  borderRadius: radius.control,
  background: colour.ground,
  color: colour.ink,
  transition: `border-color ${duration.press}, box-shadow ${duration.press}`,
  selectors: {
    '&::placeholder': { color: colour.ink3, opacity: 1 },
    '&[data-hovered]': { borderColor: colour.ink3 },
    '&[data-focused]': {
      outline: 'none',
      borderColor: colour.go,
      boxShadow: `0 0 0 3px ${colour.goSoft}`,
    },
    [`${root}[data-invalid] &`]: {
      borderColor: colour.bad,
      boxShadow: `0 0 0 3px ${colour.badSoft}`,
    },
    '&[data-disabled]': {
      borderColor: colour.line,
      background: colour.fill,
      color: colour.ink3,
      cursor: 'not-allowed',
    },
  },
});
