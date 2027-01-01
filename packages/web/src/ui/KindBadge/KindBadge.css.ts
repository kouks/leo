import { style, styleVariants } from '@vanilla-extract/css';

import { theme } from '@/theme/Theme.css';

const { colour, radius } = theme;

const base = style({
  flex: 'none',
  display: 'grid',
  placeItems: 'center',
  width: 28,
  height: 28,
  borderRadius: radius.control,
});

const plain = style([base, { background: colour.fill, color: colour.ink2 }]);

export const faint = style([
  base,
  { color: colour.ink3, boxShadow: `inset 0 0 0 1px ${colour.line}` },
]);

export const kinds = styleVariants({
  agent: [plain],
  script: [plain],
  gate: [plain],
  action: [plain],
  /** Orange means the owner, here as everywhere. */
  you: [base, { background: colour.waitSoft, color: colour.wait }],
});
