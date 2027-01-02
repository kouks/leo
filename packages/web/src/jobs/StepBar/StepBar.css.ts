import { style, styleVariants } from '@vanilla-extract/css';

import { NARROW } from '@/theme/narrow';
import { theme } from '@/theme/Theme.css';

const { colour, duration, ease } = theme;

export const track = style({
  display: 'inline-block',
  width: 40,
  height: 4,
  marginRight: 8,
  borderRadius: 2,
  background: colour.line2,
  verticalAlign: 'middle',
  overflow: 'hidden',
  '@media': { [NARROW]: { display: 'none' } },
});

const passed = style({
  display: 'block',
  height: '100%',
  borderRadius: 2,
  background: colour.ink3,
  transition: `width ${duration.move} ${ease.out}, background-color ${duration.enter}`,
});

export const statuses = styleVariants({
  running: [passed, { background: colour.go }],
  waiting: [passed, { background: colour.waitLine }],
  failed: [passed, { background: colour.bad }],
  paused: [passed],
  stopped: [passed],
  done: [passed],
});
