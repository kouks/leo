import { style } from '@vanilla-extract/css';

import { text } from '@/theme/text';
import { theme } from '@/theme/Theme.css';

const { colour, duration, radius } = theme;

export const root = style({ display: 'flex', flexDirection: 'column', gap: 6, minWidth: 0 });

/** It looks like the field, with the buttons inside its border. */
export const box = style({
  display: 'flex',
  alignItems: 'flex-end',
  gap: 4,
  padding: 3,
  border: `1px solid ${colour.line2}`,
  borderRadius: radius.card,
  background: colour.ground,
  transition: `border-color ${duration.press}, box-shadow ${duration.press}`,
  selectors: {
    '&:hover': { borderColor: colour.ink3 },
    '&:has(textarea:focus)': {
      borderColor: colour.go,
      boxShadow: `0 0 0 3px ${colour.goSoft}`,
    },
    '&:has(textarea:disabled)': { borderColor: colour.line, background: colour.fill },
  },
});

/** As high as its text. A browser without `field-sizing` scrolls in one line instead. */
export const words = style({
  ...text.body,
  flex: 1,
  minWidth: 0,
  minHeight: 32,
  maxHeight: 160,
  padding: '6px 8px',
  border: 0,
  outline: 'none',
  background: 'none',
  color: colour.ink,
  fieldSizing: 'content',
  resize: 'none',
  selectors: {
    '&::placeholder': { color: colour.ink3, opacity: 1 },
    '&:disabled': { color: colour.ink3, cursor: 'not-allowed' },
  },
});
