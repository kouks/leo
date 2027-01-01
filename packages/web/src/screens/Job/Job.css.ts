import { style } from '@vanilla-extract/css';

import { NARROW } from '@/theme/narrow';
import { text } from '@/theme/text';
import { theme } from '@/theme/Theme.css';

const LINE = `1px solid ${theme.colour.line}`;

export const meta = style(text.meta);
export const none = style({ ...text.meta, padding: '16px 24px' });

export const padded = style({ padding: '16px 24px' });

export const rail = style({ padding: '18px 24px 16px', borderBottom: LINE });

export const body = style({
  flex: 1,
  display: 'grid',
  gridTemplateColumns: 'minmax(0, 1fr) 288px',
  '@media': { [NARROW]: { gridTemplateColumns: 'minmax(0, 1fr)', alignContent: 'start' } },
});

export const main = style({ minWidth: 0 });

/** The message box, until it stands in the run of the agent that hears it. */
export const message = style({ padding: '16px 24px', borderBottom: LINE });

export const side = style({
  borderLeft: LINE,
  '@media': { [NARROW]: { borderLeft: 0, borderTop: LINE } },
});
