import { style } from '@vanilla-extract/css';

export const root = style({
  flex: '1 1 260px',
  display: 'flex',
  alignItems: 'center',
  gap: 8,
  maxWidth: 380,
});
export const words = style({ flex: 1, minWidth: 0 });
