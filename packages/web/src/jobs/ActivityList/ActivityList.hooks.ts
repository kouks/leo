import { useState } from 'react';

import { partsOf } from '../activityParts';
import type { ActivityListProps } from './ActivityList';

export const useActivityList = (props: ActivityListProps) => {
  const { activity, opened, onOpenChange, ...shared } = props;
  const [seen] = useState(activity[0]?.seq ?? 0);
  return {
    seen,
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
