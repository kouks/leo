import { globalStyle, style } from '@vanilla-extract/css';

import { theme } from '@/theme/Theme.css';

const { colour, duration, radius } = theme;

export const root = style({ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8 });
/** Without chips before it, "Add" begins where the label does. */
globalStyle(`${root} > button:first-child`, { marginLeft: -12 });
export const chosen = style({ display: 'contents' });

export const chip = style({
  display: 'inline-flex',
  alignItems: 'stretch',
  minWidth: 0,
  maxWidth: '100%',
  height: 32,
  border: `1px solid ${colour.line2}`,
  borderRadius: radius.control,
  fontSize: 13,
});
export const title = style({
  alignSelf: 'center',
  paddingLeft: 10,
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
});
export const remove = style({
  display: 'grid',
  placeItems: 'center',
  flex: 'none',
  width: 30,
  border: 0,
  borderRadius: radius.control,
  background: 'none',
  color: colour.ink3,
  cursor: 'pointer',
  transition: `color ${duration.press}`,
  selectors: { '&[data-hovered]': { color: colour.ink } },
});
