import { style } from '@vanilla-extract/css';

import { ring } from '@/theme/ring';
import { theme } from '@/theme/Theme.css';

const { colour, duration, ease, shadow } = theme;

export const button = style({
  display: 'inline-flex',
  alignItems: 'center',
  alignSelf: 'flex-start',
  gap: 10,
  minHeight: 32,
  cursor: 'pointer',
  selectors: { '&[data-disabled]': { cursor: 'not-allowed' } },
});

export const inline = style([
  button,
  {
    alignSelf: 'auto',
    flexDirection: 'row-reverse',
    justifyContent: 'space-between',
    minHeight: 40,
  },
]);

export const track = style({
  position: 'relative',
  flex: 'none',
  width: 34,
  height: 20,
  borderRadius: 10,
  background: colour.line2,
  transition: `background-color ${duration.exit}`,
  selectors: {
    /** The thumb. */
    '&::after': {
      content: '',
      position: 'absolute',
      top: 2,
      left: 2,
      width: 16,
      height: 16,
      borderRadius: '50%',
      background: colour.ground,
      boxShadow: shadow.thumb,
      transition: `transform ${duration.enter} ${ease.out}`,
    },
    [`${button}[data-selected] &`]: { background: colour.go },
    [`${button}[data-selected] &::after`]: { transform: 'translateX(14px)' },
    [`${button}[data-focus-visible] &`]: ring,
    [`${button}[data-disabled] &`]: { opacity: 0.45 },
  },
});
