import { style } from '@vanilla-extract/css';

import { text as type } from '@/theme/text';

export const root = style({ display: 'flex', gap: 14 });

export const time = style({ ...type.meta, flex: 'none', width: 44 });
/** What an agent or the owner wrote may have lines of its own. */
export const text = style({ minWidth: 0, overflowWrap: 'anywhere', whiteSpace: 'pre-line' });
