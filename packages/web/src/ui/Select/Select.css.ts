import { keyframes, style } from '@vanilla-extract/css';

import { fadeIn, fadeOut } from '@/theme/Fade.css';
import { REDUCED_MOTION } from '@/theme/motion';
import { ring } from '@/theme/ring';
import { theme } from '@/theme/Theme.css';
import { input } from '@/ui/Field/Field.css';

const { colour, duration, ease, radius, shadow } = theme;

export const trigger = style([
  input,
  {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingRight: 8,
    textAlign: 'left',
    cursor: 'pointer',
  },
]);

export const value = style({
  minWidth: 0,
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
  selectors: { '&[data-placeholder]': { color: colour.ink3 } },
});

const pop = keyframes({ from: { opacity: 0, transform: 'scale(.96)' } });
const unpop = keyframes({ to: { opacity: 0, transform: 'scale(.98)' } });

/** Quicker than what else arrives: the owner is waiting to pick. */
export const menu = style({
  minWidth: 'var(--trigger-width)',
  maxHeight: 320,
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
    [REDUCED_MOTION]: {
      selectors: {
        '&[data-entering]': { animationName: fadeIn },
        '&[data-exiting]': { animationName: fadeOut },
      },
    },
  },
});

export const item = style({
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: 12,
  minHeight: 32,
  padding: '4px 8px',
  borderRadius: radius.control,
  cursor: 'pointer',
  selectors: {
    '&[data-focused]': { outline: 'none', background: colour.fill },
    '&[data-focus-visible]': { ...ring, outlineOffset: -2 },
  },
});
