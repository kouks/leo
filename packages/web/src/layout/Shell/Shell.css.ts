import { style } from '@vanilla-extract/css';

import { NARROW } from '@/theme/narrow';
import { theme } from '@/theme/Theme.css';

const { colour, radius, shadow } = theme;

export const root = style({
  display: 'grid',
  gridTemplateColumns: '208px minmax(0, 1fr)',
  minHeight: '100dvh',
  background: colour.shell,
  '@media': { [NARROW]: { gridTemplate: 'auto 1fr / minmax(0, 1fr)' } },
});

export const main = style({
  display: 'flex',
  padding: '8px 8px 8px 0',
  '@media': { [NARROW]: { padding: '0 8px 8px' } },
});

export const card = style({
  position: 'relative',
  flex: 1,
  minWidth: 0,
  display: 'flex',
  flexDirection: 'column',
  borderRadius: radius.card,
  background: colour.ground,
  boxShadow: `0 0 0 1px ${colour.line}, ${shadow.card}`,
  overflow: 'clip',
});
