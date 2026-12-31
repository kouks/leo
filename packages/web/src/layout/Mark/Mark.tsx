import * as css from './Mark.css';

/** Leo's face, drawn heavier than an icon so it holds at 24 px. The name beside it says what it is. */
export const Mark = () => (
  <svg className={css.root} aria-hidden="true" width="24" height="24" viewBox="0 0 64 64">
    <path d="M12 4 13 20 8 32 20 48 32 56 44 48 56 32 51 20 52 4 42 16H22Z" />
    <path className={css.nose} d="M28.5 43h7L32 47.5Z" />
  </svg>
);
