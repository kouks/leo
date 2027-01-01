import { useState } from 'react';

import { clock } from '../clock';
import type { ActivityListProps } from './ActivityList';

export const useActivityList = ({ activity }: ActivityListProps) => {
  const [newestAtFirst] = useState(activity[0]?.seq ?? 0);
  return {
    lines: activity.map((line) => ({
      ...line,
      time: clock(line.at),
      isNew: line.seq > newestAtFirst,
    })),
  };
};
