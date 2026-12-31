import { style } from '@vanilla-extract/css';

/** Stays at the bottom of the window, or of the card if that ends sooner, and takes no room. */
export const root = style({
  position: 'sticky',
  zIndex: 5,
  bottom: 0,
  height: 0,
  marginTop: 'auto',
});

export const place = style({ position: 'absolute', left: 24, bottom: 24 });
