import { useEffect, useRef } from 'react';

import type { ViewTabsProps } from './ViewTabs';

export const useViewTabs = ({ current }: ViewTabsProps) => {
  const list = useRef<HTMLUListElement>(null);
  useEffect(() => {
    // With the menu beside it.
    const tab = list.current?.querySelector('[aria-current]')?.parentElement;
    tab?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [current]);
  return { list };
};
