import type { ReactNode } from 'react';
import { RouterProvider } from 'react-aria-components';

import { Shell } from '@/layout/Shell/Shell';
import type { Route, RouteName } from '@/routes';
import { Expired } from '@/screens/Expired/Expired';
import { Integrations } from '@/screens/Integrations/Integrations';
import { Job } from '@/screens/Job/Job';
import { Jobs } from '@/screens/Jobs/Jobs';
import { NewJob } from '@/screens/NewJob/NewJob';
import { NotFound } from '@/screens/NotFound/NotFound';

import * as css from './App.css';
import { useApp } from './App.hooks';

type Place = { readonly id: string | null; readonly query: string };

const SCREENS: Partial<Record<RouteName, (place: Place) => ReactNode>> = {
  jobs: ({ query }) => <Jobs query={query} />,
  job: ({ id }) => <Job id={id ?? ''} />,
  newJob: () => <NewJob />,
  integrations: () => <Integrations />,
};

const screenOf = (route: Route | null, query: string) =>
  (route && SCREENS[route.name]?.({ id: route.id, query })) ?? <NotFound />;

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
