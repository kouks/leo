import { Button } from '@/ui/Button/Button';

import * as css from './ShowMore.css';

export type ShowMoreProps = { readonly count: number; readonly onPress: () => void };

/** Ends a table that doesn't show all its jobs yet. */
export const ShowMore = ({ count, onPress }: ShowMoreProps) => (
  <div className={css.root}>
    <Button variant="quiet" onPress={onPress}>
      Show {count} more
    </Button>
  </div>
);
