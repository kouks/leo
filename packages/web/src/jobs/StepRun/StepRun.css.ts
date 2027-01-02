import { globalStyle, style } from '@vanilla-extract/css';

import { enter } from '@/theme/Enter.css';
import { text } from '@/theme/text';
import { theme } from '@/theme/Theme.css';

const { colour, duration, ease, font, radius } = theme;

/** Room for the result beside the name. */
const WIDE = '(min-width: 600px)';

/** Where the words begin, right of the badge. */
const INDENT = 38;

/** How far the header's ground reaches past the run, on both sides. */
const BLEED = 12;

export const root = style({ containerType: 'inline-size' });

export const header = style({
  position: 'relative',
  display: 'grid',
  gridTemplateAreas: '"name time chevron" "result result result"',
  gridTemplateColumns: 'minmax(0, 1fr) auto 16px',
  alignItems: 'center',
  gap: '4px 10px',
  width: `calc(100% + ${2 * BLEED}px)`,
  minHeight: 48,
  margin: `0 -${BLEED}px`,
  padding: `14px ${BLEED}px 10px ${INDENT + BLEED}px`,
  border: 0,
  borderRadius: radius.control,
  background: 'none',
  font: `400 14px/20px ${font.sans}`,
  color: 'inherit',
  textAlign: 'left',
  cursor: 'pointer',
  transition: `background-color ${duration.press}`,
  // Whoever comes to it from its step's card sees some of what it opened to.
  scrollMargin: '24px 0 200px',
  selectors: { '&[data-hovered]': { background: colour.fill } },
  '@container': {
    [WIDE]: {
      gridTemplateAreas: '"name result time chevron"',
      gridTemplateColumns: '140px minmax(0, 1fr) auto 16px',
      padding: `4px ${BLEED}px 4px ${INDENT + BLEED}px`,
    },
  },
});

export const litHeader = style([header, { background: colour.fill }]);

/** The pointer is on it, or on its step's card. */
const POINTED = `:is(${header}[data-hovered], ${litHeader})`;

/** Above and below it, its ground hides the line that runs down the list. */
export const badge = style({
  position: 'absolute',
  top: 10,
  left: BLEED,
  borderRadius: radius.control,
  boxShadow: `0 4px ${colour.ground}, 0 -4px ${colour.ground}`,
});

/** The badge stands out from the ground that the header has now, and that hides the line. */
globalStyle(`${POINTED} ${badge}`, { boxShadow: 'none' });
globalStyle(`${POINTED} ${badge} > *`, {
  background: colour.ground,
  boxShadow: `inset 0 0 0 1px ${colour.line}`,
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

export const body = style({
  padding: `4px 0 10px ${INDENT}px`,
  '@container': { [WIDE]: { paddingRight: 26 } },
});

export const message = style({ paddingBottom: 6 });

export const lines = style({ fontSize: 13, color: colour.ink2 });

export const line = style({ padding: '4px 0' });
export const newLine = style([line, enter]);
