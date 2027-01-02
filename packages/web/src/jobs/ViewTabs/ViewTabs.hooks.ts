import { useEffect, useRef } from 'react';

import type { ViewTabsProps } from './ViewTabs';

export const useViewTabs = ({ saved, current }: ViewTabsProps) => {
  const list = useRef<HTMLUListElement>(null);
  const currentLink = () => list.current?.querySelector<HTMLElement>('[aria-current]');
  useEffect(() => {
    // With the menu beside it.
    currentLink()?.parentElement?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [current]);
  const count = useRef(saved.length);
  useEffect(() => {
    // A view that is deleted takes the focus with it, which was in its menu.
    const isDeleted = saved.length < count.current;
    if (isDeleted && document.activeElement === document.body) currentLink()?.focus();
    count.current = saved.length;
  }, [saved.length]);
  return { list };
};
