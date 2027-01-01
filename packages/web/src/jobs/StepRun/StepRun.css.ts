import { globalStyle, style } from '@vanilla-extract/css';

import { enter } from '@/theme/Enter.css';
import { text } from '@/theme/text';
import { theme } from '@/theme/Theme.css';

const { colour, duration, ease, font, radius } = theme;

/** Room for the result beside the name. */
const WIDE = '(min-width: 600px)';

/** Where the words begin, right of the badge. */
const INDENT = 38;

export const root = style({ containerType: 'inline-size' });

export const header = style({
  position: 'relative',
  display: 'grid',
  gridTemplateAreas: '"name time chevron" "result result result"',
  gridTemplateColumns: 'minmax(0, 1fr) auto 16px',
  alignItems: 'center',
  gap: '4px 10px',
  width: '100%',
  minHeight: 48,
  padding: `14px 0 10px ${INDENT}px`,
  border: 0,
  borderRadius: radius.control,
  background: 'none',
  font: `400 14px/20px ${font.sans}`,
  color: 'inherit',
  textAlign: 'left',
  cursor: 'pointer',
  '@container': {
    [WIDE]: {
      gridTemplateAreas: '"name result time chevron"',
      gridTemplateColumns: '140px minmax(0, 1fr) auto 16px',
      padding: `4px 0 4px ${INDENT}px`,
    },
  },
});

/** Above and below it, its ground hides the line that runs down the list. */
export const badge = style({
  position: 'absolute',
  top: 10,
  left: 0,
  borderRadius: radius.control,
  boxShadow: `0 4px ${colour.ground}, 0 -4px ${colour.ground}`,
});

export const name = style({ gridArea: 'name', fontWeight: 500 });
export const round = style({ fontWeight: 400, color: colour.ink3 });

export const result = style({
  gridArea: 'result',
  display: 'flex',
  flexWrap: 'wrap',
  alignItems: 'center',
  gap: '4px 10px',
  minWidth: 0,
  '@container': { [WIDE]: { flexWrap: 'nowrap' } },
});

export const outcome = style({ flex: 'none', '@container': { [WIDE]: { width: 132 } } });

export const back = style({
  display: 'inline-flex',
  alignItems: 'center',
  gap: 6,
  fontWeight: 500,
  whiteSpace: 'nowrap',
  color: colour.bad,
});

/** One line. The end of the run has all of it. */
export const gist = style({
  flex: '1 1 160px',
  minWidth: 0,
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
  color: colour.ink2,
});

export const time = style({ ...text.meta, gridArea: 'time', whiteSpace: 'nowrap' });

export const chevron = style({
  gridArea: 'chevron',
  display: 'grid',
  color: colour.ink3,
  transition: `rotate ${duration.enter} ${ease.out}, color ${duration.press}`,
});
globalStyle(`${header}[aria-expanded="true"] ${chevron}`, { rotate: '180deg' });
globalStyle(`${header}[data-hovered] ${chevron}`, { color: colour.ink });

export const lines = style({
  padding: `0 26px 10px ${INDENT}px`,
  fontSize: 13,
  color: colour.ink2,
});

export const line = style({ padding: '4px 0' });
export const newLine = style([line, enter]);
