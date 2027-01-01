import * as css from './LineCounts.css';

export type LineCountsProps = { readonly added: number; readonly removed: number };

/** `+57 −9`. The sign says it too, not only the colour. What is zero has nothing to say. */
export const LineCounts = ({ added, removed }: LineCountsProps) => (
  <>
    {added > 0 && <span className={css.added}>+{added}</span>}
    {added > 0 && removed > 0 && ' '}
    {removed > 0 && <span className={css.removed}>−{removed}</span>}
  </>
);
