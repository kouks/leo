import { keyframes, style } from '@vanilla-extract/css';

import { REDUCED_MOTION } from '@/theme/motion';
import { theme } from '@/theme/Theme.css';

const { colour, ease } = theme;

const pulse = keyframes({
  '0%': { boxShadow: `0 0 0 0 ${colour.goGlow}` },
  '70%, 100%': { boxShadow: '0 0 0 7px transparent' },
});

/** The dot of a step that is running. */
export const pulsing = style({
  background: colour.go,
  animation: `${pulse} 2.2s ${ease.out} infinite`,
  '@media': { [REDUCED_MOTION]: { animation: 'none' } },
});
