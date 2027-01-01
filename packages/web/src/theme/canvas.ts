import { theme } from './Theme.css';

const { colour } = theme;

/** The dotted ground that steps stand on, to spread into a style. */
export const canvas = {
  backgroundColor: colour.canvas,
  backgroundImage: `radial-gradient(${colour.line2} 1px, transparent 1px)`,
  backgroundPosition: '10px 10px',
  backgroundSize: '20px 20px',
} as const;
