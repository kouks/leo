import { style } from '@vanilla-extract/css';

import { theme } from '@/theme/Theme.css';

const { colour, duration, font, radius } = theme;

export const root = style({
  display: 'inline-flex',
  alignItems: 'stretch',
  minWidth: 0,
  maxWidth: '100%',
  height: 32,
  border: `1px solid ${colour.line2}`,
  borderRadius: radius.control,
  background: colour.ground,
  font: `400 13px/18px ${font.sans}`,
  whiteSpace: 'nowrap',
});

export const name = style({ alignSelf: 'center', padding: '0 8px 0 10px', color: colour.ink3 });

const part = style({
  border: 0,
  borderLeft: `1px solid ${colour.line}`,
  background: 'none',
  color: colour.ink,
  font: `500 13px/18px ${font.sans}`,
  cursor: 'pointer',
  transition: `background-color ${duration.press}, color ${duration.press}`,
  selectors: { '&[data-hovered], &[aria-expanded="true"]': { background: colour.fill } },
});

export const values = style([
  part,
  {
    minWidth: 0,
    maxWidth: 320,
    padding: '0 10px',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
  },
]);

export const remove = style([
  part,
  {
    flex: 'none',
    display: 'grid',
    placeItems: 'center',
    width: 32,
    borderRadius: `0 7px 7px 0`,
    color: colour.ink3,
    selectors: { '&[data-hovered]': { color: colour.ink } },
  },
]);
