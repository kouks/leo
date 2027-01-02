import { keyframes, style, styleVariants } from '@vanilla-extract/css';

import { REDUCED_MOTION } from '@/theme/motion';
import { theme } from '@/theme/Theme.css';

const { colour, duration, font } = theme;

const base = style({
  display: 'inline-flex',
  alignItems: 'center',
  gap: 6,
  height: 22,
  padding: '0 8px',
  borderRadius: 11,
  font: `500 12px/1 ${font.sans}`,
  whiteSpace: 'nowrap',
  transition: `color ${duration.enter}, box-shadow ${duration.enter}`,
});

export const tones = styleVariants({
  plain: [base, { background: colour.fill, color: colour.ink2 }],
  outline: [
    base,
    {
      background: colour.ground,
      color: colour.ink2,
      boxShadow: `inset 0 0 0 1px ${colour.line2}`,
    },
  ],
  faint: [
    base,
    {
      background: colour.ground,
      color: colour.ink3,
      boxShadow: `inset 0 0 0 1px ${colour.line}`,
    },
  ],
  wait: [base, { background: colour.waitSoft, color: colour.wait }],
  run: [base, { background: colour.goSoft, color: colour.go }],
  bad: [base, { background: colour.badSoft, color: colour.bad }],
});

const blink = keyframes({ '50%': { opacity: 0.35 } });

export const dot = style({
  width: 6,
  height: 6,
  borderRadius: '50%',
  background: 'currentColor',
  animation: `${blink} 1.6s ease-in-out infinite`,
  '@media': { [REDUCED_MOTION]: { animation: 'none' } },
});
