import { theme } from './Theme.css';

/** What shows where the keyboard is, to spread into a style. The base styles put it on the focused element. */
export const ring = { outline: `2px solid ${theme.colour.go}`, outlineOffset: 2 } as const;
