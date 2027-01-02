import { useEffect, useState } from 'react';

import { useConnection, usePlan, useWaitingCount } from '@/data/useLeo';
import { navigate } from '@/navigation';
import { routeAt } from '@/routes';

/** Starts keyboard and screen reader on the new screen, as a page load would. */
const focus = (screen: HTMLElement | null) => {
  screen?.focus();
};

const here = () => ({ path: location.pathname, query: location.search });

export const useApp = () => {
  const connection = useConnection();
  const waitingCount = useWaitingCount();
  const plan = usePlan();
  const [visit, setVisit] = useState({ ...here(), isFirst: true });

  useEffect(() => {
    const handleMove = () => {
      // Another view of the same page is not another screen.
      setVisit(({ path, isFirst }) => ({
        ...here(),
        isFirst: isFirst && path === location.pathname,
      }));
    };
    addEventListener('popstate', handleMove);
    return () => {
      removeEventListener('popstate', handleMove);
    };
  }, []);

  return { connection, waitingCount, plan, ...visit, route: routeAt(visit.path), navigate, focus };
};
