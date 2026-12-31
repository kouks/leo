import { keyframes, style } from '@vanilla-extract/css';

import { REDUCED_MOTION } from './motion';
import { theme } from './Theme.css';

const { duration, ease } = theme;

const rise = keyframes({ from: { opacity: 0, transform: 'translateY(8px)' } });
const fade = keyframes({ from: { opacity: 0 } });

/** Something new on the page fades in while it rises a little. */
export const enter = style({
  animation: `${rise} ${duration.enter} ${ease.out} both`,
  '@media': { [REDUCED_MOTION]: { animationName: fade } },
});
