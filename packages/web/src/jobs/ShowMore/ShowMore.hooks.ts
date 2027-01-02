import { useRef } from 'react';
import { flushSync } from 'react-dom';

import type { ShowMoreProps } from './ShowMore';

export const useShowMore = ({ onPress }: ShowMoreProps) => {
  const root = useRef<HTMLDivElement>(null);
  return {
    root,
    /** The button goes as the jobs come, so the first of them takes the focus. */
    handlePress: () => {
      const table = root.current?.previousElementSibling;
      const rows = () => [...(table?.querySelectorAll('tbody tr') ?? [])];
      const before = new Set(rows());
      flushSync(onPress);
      rows()
        .find((row) => !before.has(row))
        ?.querySelector('a')
        ?.focus();
    },
  };
};
