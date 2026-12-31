import { createGlobalTheme } from '@vanilla-extract/css';

import { TOKENS } from './tokens';

/** The tokens as CSS variables. */
export const theme = createGlobalTheme(':root', TOKENS);
