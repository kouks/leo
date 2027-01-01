import { Link } from 'react-aria-components';

import { href, type RouteName } from '@/routes';
import { Icon } from '@/ui/Icon/Icon';

import { Mark } from '../Mark/Mark';
import * as css from './Nav.css';

export type NavProps = {
  /** The page on screen. Null when there is none at this address. */
  readonly current: RouteName | null;
  /** Whether the server is out of reach for now. */
  readonly isReconnecting?: boolean;
};

/** The menu. A screen gets its link here when it is built. */
const ITEMS = [{ name: 'dashboard', label: 'Dashboard', icon: 'dashboard' }] as const;

export const Nav = ({ current, isReconnecting = false }: NavProps) => (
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
      </Link>
    ))}
    <div className={css.status} role="status">
      {isReconnecting && <span className={css.late}>Reconnecting</span>}
    </div>
  </nav>
);
