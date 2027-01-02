import { style } from '@vanilla-extract/css';

import { theme } from '@/theme/Theme.css';

/** React Aria takes what the list doesn't show now for a placeholder. */
export const chosen = style({ color: theme.colour.ink });
