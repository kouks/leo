import { RouterProvider } from 'react-aria-components';

import { Shell } from '@/layout/Shell/Shell';
import type { Route } from '@/routes';
import { Dashboard } from '@/screens/Dashboard/Dashboard';
import { Expired } from '@/screens/Expired/Expired';
import { History } from '@/screens/History/History';
import { Job } from '@/screens/Job/Job';
import { NotFound } from '@/screens/NotFound/NotFound';

import * as css from './App.css';
import { useApp } from './App.hooks';

const screenOf = (route: Route | null) => {
  if (route?.name === 'dashboard') return <Dashboard />;
  if (route?.name === 'history') return <History />;
  if (route?.name === 'job' && route.id !== null) return <Job id={route.id} />;
  return <NotFound />;
};

/** The screen for the address in the browser. */
export const App = () => {
  const { connection, waitingCount, plan, path, route, isFirst, navigate, focus } = useApp();
  return (
    <RouterProvider navigate={navigate}>
      <Shell
        current={route?.name ?? null}
        waitingCount={waitingCount}
        isReconnecting={connection === 'lost'}
        plan={plan}
      >
        <div
          key={path}
          className={isFirst ? css.screen : css.entering}
          tabIndex={-1}
          ref={isFirst ? null : focus}
        >
          {connection === 'expired' ? <Expired /> : screenOf(route)}
        </div>
      </Shell>
    </RouterProvider>
  );
};
