import { style } from '@vanilla-extract/css';

import { REDUCED_MOTION } from '@/theme/motion';
import { NARROW } from '@/theme/narrow';
import { ring } from '@/theme/ring';
import { text } from '@/theme/text';
import { theme } from '@/theme/Theme.css';

const { colour, duration, ease } = theme;

export const root = style({
  display: 'grid',
  gridTemplate: '"kind ask where ago next" / 96px minmax(0, 1fr) auto 64px 16px',
  alignItems: 'center',
  gap: '4px 12px',
  minHeight: 44,
  padding: '0 20px 0 24px',
  color: 'inherit',
  textDecoration: 'none',
  transition: `background-color ${duration.press}`,
  selectors: {
    '&[data-hovered]': { background: colour.waitHover },
    '&[data-focus-visible]': { ...ring, outlineOffset: -2 },
  },
  '@media': {
    [NARROW]: {
      gridTemplate:
        '"kind ago next" auto "ask ask ask" auto "where where where" auto / 1fr auto 16px',
      padding: '10px 20px 10px 24px',
    },
  },
});

export const kind = style({ gridArea: 'kind', display: 'flex' });

const line = style({ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' });

export const ask = style([
  line,
  {
    gridArea: 'ask',
    fontWeight: 500,
    '@media': { [NARROW]: { whiteSpace: 'normal' } },
  },
]);

export const where = style([line, { ...text.meta, gridArea: 'where' }]);
export const ago = style([line, { ...text.meta, gridArea: 'ago', textAlign: 'right' }]);

export const next = style({
  gridArea: 'next',
  display: 'flex',
  color: colour.ink3,
  transition: `transform ${duration.enter} ${ease.out}`,
  selectors: {
    [`${root}[data-hovered] > &`]: { color: colour.ink, transform: 'translateX(3px)' },
  },
  '@media': {
    [REDUCED_MOTION]: { selectors: { [`${root}[data-hovered] > &`]: { transform: 'none' } } },
  },
});
