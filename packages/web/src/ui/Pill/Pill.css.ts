import { globalStyle, style } from '@vanilla-extract/css';

import { theme } from '@/theme/Theme.css';

const { colour, duration, font } = theme;

export const root = style({
  display: 'inline-flex',
  alignItems: 'center',
  gap: 6,
  maxWidth: '100%',
  minHeight: 28,
  padding: '0 10px',
  borderRadius: 14,
  background: colour.ground,
  boxShadow: `inset 0 0 0 1px ${colour.line2}`,
  color: colour.ink,
  font: `400 13px/18px ${font.sans}`,
  textDecoration: 'none',
  whiteSpace: 'nowrap',
});

export const link = style([
  root,
  {
    transition: `background-color ${duration.press}, box-shadow ${duration.press}`,
    selectors: {
      '&[data-hovered]': {
        background: colour.fill,
        boxShadow: `inset 0 0 0 1px ${colour.ink3}`,
      },
    },
  },
]);

const HOVERED = `${link}[data-hovered] > &`;

export const icon = style({
  display: 'flex',
  marginLeft: -2,
  color: colour.ink3,
  transition: `color ${duration.press}`,
  selectors: { [HOVERED]: { color: colour.ink } },
});

export const badge = style({ marginLeft: -6 });
globalStyle(`${link}[data-hovered] > ${badge} > *`, { background: colour.ground });

/** The reference comes first, so a pill that is too long loses the end of its label. */
export const words = style({ overflow: 'hidden', textOverflow: 'ellipsis' });
export const reference = style({ fontWeight: 500 });
export const label = style({ selectors: { [`${reference} ~ &`]: { color: colour.ink2 } } });
