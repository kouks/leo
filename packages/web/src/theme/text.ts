import type { StyleRule } from '@vanilla-extract/css';

import { theme } from './theme.css';

const { colour, font } = theme;

/** The type scale, to spread into a style. `body` is what the page already has. */
export const text = {
  ask: { font: `400 22px/30px ${font.serif}`, letterSpacing: '-.01em', textWrap: 'balance' },
  title: { font: `400 19px/26px ${font.serif}`, letterSpacing: '-.005em' },
  heading: { font: `400 17px/24px ${font.serif}` },
  body: { font: `400 14px/20px ${font.sans}` },
  label: { font: `500 12px/16px ${font.sans}`, color: colour.ink3 },
  meta: { fontSize: 13, color: colour.ink3 },
  mono: { fontFamily: font.mono, fontSize: 13 },
} as const satisfies Readonly<Record<string, StyleRule>>;
