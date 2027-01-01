import { style } from '@vanilla-extract/css';

import { theme } from '@/theme/Theme.css';

export const added = style({ color: theme.colour.go });
export const removed = style({ color: theme.colour.bad });
