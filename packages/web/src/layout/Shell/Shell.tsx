import type { ReactNode } from 'react';

import type { RouteName } from '@/routes';
import { Toaster } from '@/ui/Toaster/Toaster';

import { Nav } from '../Nav/Nav';
import * as css from './Shell.css';

export type ShellProps = {
  /** The page on screen, which the menu marks. */
  readonly current: RouteName | null;
  /** How many jobs wait for the owner. */
  readonly waitingCount?: number;
  /** Whether the server is out of reach for now. */
  readonly isReconnecting?: boolean;
  readonly children: ReactNode;
};

/** The frame around every screen: the menu on the background, the screen on a card. */
export const Shell = ({ children, ...nav }: ShellProps) => (
  <div className={css.root}>
    <Nav {...nav} />
    <main className={css.main}>
      <div className={css.card}>
        {children}
        <Toaster />
      </div>
    </main>
  </div>
);
