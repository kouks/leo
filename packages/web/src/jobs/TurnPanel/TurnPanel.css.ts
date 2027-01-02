import { style } from '@vanilla-extract/css';

import { text } from '@/theme/text';
import { theme } from '@/theme/Theme.css';
import { hoverGround } from '@/ui/Button/Button.css';

const { colour } = theme;

/** Takes the focus when the panel shuts, so that Tab goes on from here. There is nothing to see. */
export const root = style({ selectors: { '&:focus-visible': { outline: 'none' } } });

export const panel = style({
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'stretch',
  gap: 14,
  padding: '20px 24px 22px',
  borderBottom: `1px solid ${colour.line}`,
  background: colour.waitTint,
  vars: { [hoverGround]: colour.waitHover },
});

/** It gets the focus when the page opens, and is nothing to press. */
export const ask = style({
  ...text.ask,
  overflowWrap: 'anywhere',
  selectors: { '&:focus-visible': { outline: 'none' } },
});
