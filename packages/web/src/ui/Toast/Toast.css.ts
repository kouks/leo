import { keyframes, style } from '@vanilla-extract/css';

import { REDUCED_MOTION } from '@/theme/motion';
import { theme } from '@/theme/Theme.css';

const { colour, duration, ease, shadow } = theme;

const rise = keyframes({ from: { opacity: 0, transform: 'translateY(12px) scale(.98)' } });
const sink = keyframes({ to: { opacity: 0, transform: 'translateY(6px)' } });
const fadeIn = keyframes({ from: { opacity: 0 } });
const fadeOut = keyframes({ to: { opacity: 0 } });

const root = style({
  display: 'flex',
  alignItems: 'center',
  gap: 6,
  minHeight: 40,
  padding: '4px 14px',
  borderRadius: 10,
  background: colour.ink,
  color: colour.onInk,
  fontSize: 13,
  boxShadow: shadow.lift,
  selectors: { '&:has(button)': { paddingRight: 4 } },
});

export const arriving = style([
  root,
  {
    animation: `${rise} ${duration.enter} ${ease.out} both`,
    '@media': { [REDUCED_MOTION]: { animationName: fadeIn } },
  },
]);

export const leaving = style([
  root,
  {
    animation: `${sink} ${duration.exit} ${ease.in} both`,
    '@media': { [REDUCED_MOTION]: { animationName: fadeOut } },
  },
]);
