import { style } from '@vanilla-extract/css';

/** Two fields beside each other, as long as there is room. */
export const pair = style({
  display: 'grid',
  gridTemplateColumns: 'repeat(auto-fit, minmax(min(240px, 100%), 1fr))',
  alignItems: 'start',
  gap: 16,
});
