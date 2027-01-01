import { style } from '@vanilla-extract/css';

import { text as type } from '@/theme/text';
import { theme } from '@/theme/Theme.css';

export const root = style({ display: 'flex', gap: 14 });
/** What the owner said stands out from what the agents did. */
export const owners = style([root, { color: theme.colour.ink }]);

export const time = style({ ...type.meta, flex: 'none', width: 44 });
export const unread = style({ color: theme.colour.ink3, whiteSpace: 'nowrap' });
/** What an agent or the owner wrote may have lines of its own. */
export const text = style({ minWidth: 0, overflowWrap: 'anywhere', whiteSpace: 'pre-line' });
