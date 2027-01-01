import { useState } from 'react';

import { partsOf } from '../activityParts';
import type { ActivityListProps } from './ActivityList';

export const useActivityList = ({ activity, opened, onOpenChange }: ActivityListProps) => {
  const [seen] = useState(activity[0]?.seq ?? 0);
  return {
    seen,
    parts: partsOf(activity).map((part) => {
      if (!('lines' in part)) return { id: part.seq, isNew: part.seq > seen, line: part };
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
