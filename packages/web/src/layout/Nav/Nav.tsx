import { Link, VisuallyHidden } from 'react-aria-components';

import { href, type RouteName } from '@/routes';
import { Chip } from '@/ui/Chip/Chip';
import { Icon } from '@/ui/Icon/Icon';
import type { IconName } from '@/ui/iconPaths';

import { Mark } from '../Mark/Mark';
import * as css from './Nav.css';

export type NavProps = {
  /** The page on screen. Null when there is none at this address. */
  readonly current: RouteName | null;
  /** How many jobs wait for the owner. */
  readonly waitingCount?: number;
  /** Whether the server is out of reach for now. */
  readonly isReconnecting?: boolean;
};

/** The menu. A screen gets its link here when it is built. */
const ITEMS: readonly {
  readonly name: 'dashboard' | 'history';
  readonly label: string;
  readonly icon: IconName;
}[] = [{ name: 'dashboard', label: 'Dashboard', icon: 'dashboard' }];

export const Nav = ({ current, waitingCount = 0, isReconnecting = false }: NavProps) => (
  <nav className={css.root} aria-label="Main">
    <div className={css.brand}>
      <Mark />
      Leo
    </div>
    {ITEMS.map(({ name, label, icon }) => (
      <Link
        key={name}
        className={css.link}
        href={href(name)}
        {...(name === current && { 'aria-current': 'page' as const })}
      >
        <Icon name={icon} />
        {label}
        {name === 'dashboard' && waitingCount > 0 && (
          <span className={css.count}>
            <Chip tone="wait">
              {waitingCount}
              <VisuallyHidden> waiting for you</VisuallyHidden>
            </Chip>
          </span>
        )}
      </Link>
    ))}
    <div className={css.status} role="status">
      {isReconnecting && <span className={css.late}>Reconnecting</span>}
    </div>
  </nav>
);
