import { style } from '@vanilla-extract/css';

export const root = style({
  flex: 'none',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 5,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
});

export const nose = style({ fill: 'currentColor', strokeWidth: 1.5 });
