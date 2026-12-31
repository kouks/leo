import { style } from '@vanilla-extract/css';

import { text } from '@/theme/text';
import { theme } from '@/theme/Theme.css';

const { colour, duration } = theme;

const asks = style({
  paddingBottom: 6,
  borderBottom: `1px solid ${colour.line}`,
  transition: `background-color ${duration.enter}`,
});

export const someAsks = style([asks, { background: colour.waitTint }]);
export const noAsks = style([asks]);

export const heading = style({ ...text.heading, padding: '12px 24px 8px' });
export const list = style({ margin: 0, padding: 0, listStyle: 'none' });
export const none = style({ ...text.meta, padding: '0 24px 10px' });
