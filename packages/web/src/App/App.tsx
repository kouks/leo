import { RouterProvider } from 'react-aria-components';

import { Shell } from '@/layout/Shell/Shell';
import type { Route } from '@/routes';
import { Expired } from '@/screens/Expired/Expired';
import { Integrations } from '@/screens/Integrations/Integrations';
import { Job } from '@/screens/Job/Job';
import { Jobs } from '@/screens/Jobs/Jobs';
import { NotFound } from '@/screens/NotFound/NotFound';

import * as css from './App.css';
import { useApp } from './App.hooks';

const screenOf = (route: Route | null, query: string) => {
  if (route?.name === 'jobs') return <Jobs query={query} />;
  if (route?.name === 'job' && route.id !== null) return <Job id={route.id} />;
  if (route?.name === 'integrations') return <Integrations />;
  return <NotFound />;
};

/** The screen for the address in the browser. */
export const App = () => {
  const { connection, waitingCount, plan, path, query, route, isFirst, navigate, focus } = useApp();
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
          {connection === 'expired' ? <Expired /> : screenOf(route, query)}
        </div>
      </Shell>
    </RouterProvider>
  );
};
