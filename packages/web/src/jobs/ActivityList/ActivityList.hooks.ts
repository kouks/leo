import { useEffect, useRef, useState } from 'react';

import { REDUCED_MOTION } from '@/theme/motion';

import { partsOf } from '../activityParts';
import type { ActivityListProps } from './ActivityList';

/** Settles once the folds in the list have moved, and what is below them with them. */
const foldsMoved = (list: Element) => {
  const moves = list.getAnimations({ subtree: true });
  return Promise.allSettled(
    moves.flatMap((move) => (move instanceof CSSTransition ? move.finished : [])),
  );
};

/** Brings the owner to a run: the keyboard at once, and the page when the run has its place. */
const useGoTo = (goTo: ActivityListProps['goTo']) => {
  const target = useRef<HTMLLIElement>(null);
  useEffect(() => {
    const header = target.current?.querySelector('button');
    if (!goTo || !target.current?.parentElement || !header) return;
    let isLatest = true;
    header.focus({ preventScroll: true });
    void foldsMoved(target.current.parentElement).then(() => {
      const behavior = matchMedia(REDUCED_MOTION).matches ? 'instant' : 'smooth';
      if (isLatest) header.scrollIntoView({ block: 'nearest', behavior });
    });
    return () => {
      isLatest = false;
    };
  }, [goTo]);
  return target;
};

export const useActivityList = (props: ActivityListProps) => {
  const { activity, opened, onOpenChange, goTo, ...shared } = props;
  const target = useGoTo(goTo);
  const [seen] = useState(activity[0]?.seq ?? 0);
  return {
    ...{ seen, target },
    /** What every run gets. */
    shared,
    parts: partsOf(activity).map((part) => {
      if (!('lines' in part)) {
        const { seq } = part;
        const isUnread = shared.unread?.includes(seq) ?? false;
        return { id: seq, isNew: seq > seen, line: part, isUnread };
      }
      const { id, ending } = part;
      return {
        id,
        isNew: id > seen,
        run: part,
        isOpen: opened[id] ?? ending === null,
        handleOpenChange: (isOpen: boolean) => {
          onOpenChange(id, isOpen);
        },
      };
    }),
  };
};
