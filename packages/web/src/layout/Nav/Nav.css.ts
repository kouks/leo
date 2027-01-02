import { style } from '@vanilla-extract/css';

import { fadeIn } from '@/theme/Fade.css';
import { text } from '@/theme/text';
import { theme } from '@/theme/Theme.css';

const { colour, duration, font, radius } = theme;

export const root = style({
  display: 'flex',
  flexDirection: 'column',
  gap: 2,
  padding: '12px 8px 12px 12px',
});

export const brand = style({
  display: 'flex',
  alignItems: 'center',
  gap: 8,
  minHeight: 36,
  marginBottom: 10,
  paddingLeft: 8,
  font: `400 22px/28px ${font.serif}`,
});

export const add = style({ marginLeft: 'auto' });

export const link = style({
  display: 'flex',
  alignItems: 'center',
  gap: 10,
  minHeight: 32,
  padding: '0 8px',
  borderRadius: radius.control,
  color: colour.ink2,
  textDecoration: 'none',
  transition: `background-color ${duration.press}, color ${duration.press}`,
  selectors: {
    '&[data-hovered]': { background: colour.hover, color: colour.ink },
    '&[aria-current]': {
      background: colour.ground,
      color: colour.ink,
      fontWeight: 500,
      boxShadow: `0 0 0 1px ${colour.line}`,
    },
  },
});

export const count = style({ display: 'flex', marginLeft: 'auto' });

/** At the bottom of the window, however long the page is. */
export const foot = style({ position: 'sticky', bottom: 4, marginTop: 'auto' });

export const status = style({ ...text.meta, padding: '0 8px' });

/** Most drops are over within a second, and not worth a word. */
export const late = style({ animation: `${fadeIn} ${duration.enter} 1s both` });
