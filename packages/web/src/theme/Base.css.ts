import { globalStyle } from '@vanilla-extract/css';

import { REDUCED_MOTION } from './motion';
import { ring } from './ring';
import { text } from './text';
import { theme } from './Theme.css';

const { colour, duration } = theme;

globalStyle('*, *::before, *::after', {
  boxSizing: 'border-box',
  '@media': {
    // Colours may still fade. Whatever moves or changes size gets there at once.
    [REDUCED_MOTION]: {
      transitionProperty:
        'color, background-color, border-color, box-shadow, text-decoration-color, opacity !important',
    },
  },
});

globalStyle('body', {
  ...text.body,
  margin: 0,
  background: colour.ground,
  color: colour.ink,
  caretColor: colour.go,
  fontVariantNumeric: 'tabular-nums',
  scrollbarColor: `${colour.line2} transparent`,
  WebkitFontSmoothing: 'antialiased',
});

globalStyle('h1, h2, h3, p, ul, ol', { margin: 0, padding: 0 });
globalStyle('h1, h2, h3', { font: 'inherit' });
globalStyle('ul, ol', { listStyle: 'none' });
globalStyle('code', text.mono);

globalStyle('::selection', { background: colour.goSoft });
// It weighs nothing, so that a component's own outline wins wherever its styles end up.
globalStyle(':where(:focus-visible)', ring);

/** A link in running text. A component that draws a link gives it a class. */
globalStyle('a:not([class])', {
  color: 'inherit',
  textDecorationColor: colour.line2,
  textUnderlineOffset: 4,
  transition: `text-decoration-color ${duration.press}`,
});
globalStyle('a:not([class]):hover', { textDecorationColor: colour.ink });
