import { keyframes, style } from '@vanilla-extract/css';

import { fadeIn, fadeOut } from '@/theme/Fade.css';
import { REDUCED_MOTION } from '@/theme/motion';
import { NARROW } from '@/theme/narrow';
import { theme } from '@/theme/Theme.css';

const { colour, duration, ease, shadow } = theme;

const pop = keyframes({ from: { opacity: 0, transform: 'scale(.96)' } });
const unpop = keyframes({ to: { opacity: 0, transform: 'scale(.98)' } });

/** Quicker than what else arrives: the owner is waiting to pick. */
export const root = style({
  minWidth: 'var(--trigger-width)',
  maxWidth: 'calc(100vw - 16px)',
  overflow: 'auto',
  padding: 4,
  borderRadius: 10,
  background: colour.ground,
  boxShadow: `0 0 0 1px ${colour.line}, ${shadow.lift}`,
  transformOrigin: 'top',
  selectors: {
    '&[data-placement="top"]': { transformOrigin: 'bottom' },
    '&[data-entering]': { animation: `${pop} ${duration.exit} ${ease.out} both` },
    '&[data-exiting]': { animation: `${unpop} ${duration.press} ${ease.in} both` },
  },
  '@media': {
    /** A second menu has no room beside the first: it goes over it, and leaves its words in sight. */
    [NARROW]: {
      selectors: {
        '&[data-trigger="SubmenuTrigger"]': { right: '8px !important', left: 'auto !important' },
      },
    },
    [REDUCED_MOTION]: {
      selectors: {
        '&[data-entering]': { animationName: fadeIn },
        '&[data-exiting]': { animationName: fadeOut },
      },
    },
  },
});
