import { useEffect, useState } from 'react';

import { useConnection, useWaitingCount } from '@/data/useLeo';
import { navigate } from '@/navigation';
import { routeAt } from '@/routes';

/** Starts keyboard and screen reader on the new screen, as a page load would. */
const focus = (screen: HTMLElement | null) => {
  screen?.focus();
};

export const useApp = () => {
  const connection = useConnection();
  const waitingCount = useWaitingCount();
  const [{ path, isFirst }, setVisit] = useState({ path: location.pathname, isFirst: true });

  useEffect(() => {
    const handleMove = () => {
      setVisit({ path: location.pathname, isFirst: false });
    };
    addEventListener('popstate', handleMove);
    return () => {
      removeEventListener('popstate', handleMove);
    };
  }, []);

  return { connection, waitingCount, path, route: routeAt(path), isFirst, navigate, focus };
};
