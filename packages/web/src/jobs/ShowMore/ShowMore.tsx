import { Button } from '@/ui/Button/Button';

import * as css from './ShowMore.css';
import { useShowMore } from './ShowMore.hooks';

export type ShowMoreProps = { readonly count: number; readonly onPress: () => void };

/** Goes right after a table that doesn't show all its jobs yet. */
export const ShowMore = (props: ShowMoreProps) => {
  const { root, handlePress } = useShowMore(props);
  return (
    <div className={css.root} ref={root}>
      <Button variant="quiet" onPress={handlePress}>
        Show {props.count} more
      </Button>
    </div>
  );
};
