import { style } from '@vanilla-extract/css';

import { text } from '@/theme/text';
import { theme } from '@/theme/Theme.css';

const { colour, radius } = theme;

export const section = style({
  display: 'flex',
  flexDirection: 'column',
  gap: 14,
  padding: '20px 0',
  borderBottom: `1px solid ${colour.line}`,
  selectors: { '&:last-child': { borderBottom: 0 } },
});

export const label = style(text.label);
export const meta = style(text.meta);

export const swatches = style({ display: 'flex', flexWrap: 'wrap', gap: 14 });
export const swatch = style({ width: 88, fontSize: 12, lineHeight: '16px', color: colour.ink2 });
export const sample = style({
  display: 'block',
  height: 48,
  marginBottom: 8,
  borderRadius: radius.control,
  boxShadow: `inset 0 0 0 1px ${colour.line}`,
});
export const hex = style({ display: 'block', fontSize: 12 });

export const rows = style({ display: 'flex', flexDirection: 'column', gap: 10, maxWidth: 760 });
export const row = style({ display: 'flex', alignItems: 'center', gap: 14 });
export const end = style([meta, { marginLeft: 'auto' }]);
export const name = style({ width: 56 });
export const bar = style({ height: 6, borderRadius: 3, background: colour.ink });

export const ask = style(text.ask);
export const title = style(text.title);
export const heading = style(text.heading);
export const body = style(text.body);
export const mono = style(text.mono);
