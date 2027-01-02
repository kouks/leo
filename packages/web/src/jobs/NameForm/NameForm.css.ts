import { style } from '@vanilla-extract/css';

export const root = style({ width: 292, maxWidth: '100%', padding: 8, outline: 'none' });
export const form = style({
  display: 'grid',
  gridTemplateColumns: 'minmax(0, 1fr) auto',
  alignItems: 'start',
  gap: 8,
});
