import { RouterProvider } from 'react-aria-components';

import { Shell } from '@/layout/Shell/Shell';
import type { Route } from '@/routes';
import { Dashboard } from '@/screens/Dashboard/Dashboard';
import { NotFound } from '@/screens/NotFound/NotFound';

import * as css from './App.css';
import { useApp } from './App.hooks';

const screenOf = (route: Route | null) =>
  route?.name === 'dashboard' ? <Dashboard /> : <NotFound />;

/** The screen for the address in the browser. */
export const App = () => {
  const { path, route, isFirst, navigate, focus } = useApp();
  return (
    <RouterProvider navigate={navigate}>
      <Shell current={route?.name ?? null}>
        <div
          key={path}
          className={isFirst ? css.screen : css.entering}
          tabIndex={-1}
          ref={isFirst ? null : focus}
        >
          {screenOf(route)}
        </div>
      </Shell>
    </RouterProvider>
  );
};
