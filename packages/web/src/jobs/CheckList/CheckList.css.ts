import { globalStyle, style } from '@vanilla-extract/css';

import { text } from '@/theme/text';
import { theme } from '@/theme/Theme.css';

const { colour, duration, ease, font, radius } = theme;

export const root = style({ padding: '2px 24px 16px' });
export const item = style({ borderBottom: `1px solid ${colour.line}` });

export const row = style({
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: 14,
  width: '100%',
  minHeight: 42,
});

export const trigger = style([
  row,
  {
    padding: 0,
    border: 0,
    background: 'none',
    font: `400 14px/20px ${font.sans}`,
    color: 'inherit',
    textAlign: 'left',
    cursor: 'pointer',
  },
]);

export const name = style({ display: 'flex', alignItems: 'center', gap: 6, color: colour.ink });

globalStyle(`${name} > svg`, {
  color: colour.ink3,
  transition: `rotate ${duration.enter} ${ease.out}`,
});
globalStyle(`${trigger}[aria-expanded="true"] svg`, { rotate: '180deg' });

/** It is read, not copied into a file, so its long lines break. */
export const output = style({
  ...text.mono,
  margin: '0 0 12px',
  padding: '10px 12px',
  borderRadius: radius.control,
  background: colour.fill,
  whiteSpace: 'pre-wrap',
  overflowWrap: 'anywhere',
});
