import { Link, VisuallyHidden } from 'react-aria-components';

import type { PlanUsage } from '@leo/core/executor';

import { href, type RouteName } from '@/routes';
import { Chip } from '@/ui/Chip/Chip';
import { Icon } from '@/ui/Icon/Icon';
import { LinkButton } from '@/ui/LinkButton/LinkButton';

import { Mark } from '../Mark/Mark';
import { UsageMeter } from '../UsageMeter/UsageMeter';
import * as css from './Nav.css';

export type NavProps = {
  /** The page on screen. Null when there is none at this address. */
  readonly current: RouteName | null;
  /** How many jobs wait for the owner. */
  readonly waitingCount?: number;
  /** Whether the server is out of reach for now. */
  readonly isReconnecting?: boolean;
  /** Where the owner's Claude plan stands. */
  readonly plan?: PlanUsage | null;
};

/** The menu. A screen gets its link here when it is built. */
const ITEMS = [
  { name: 'jobs', label: 'Jobs', icon: 'jobs' },
  { name: 'integrations', label: 'Integrations', icon: 'integrations' },
] as const;

const brand = (
  <div className={css.brand}>
    <Mark />
    Leo
    <div className={css.add}>
      <LinkButton href={href('newJob')} icon="plus" label="New job" variant="quiet" />
    </div>
  </div>
);

export const Nav = ({
  current,
  waitingCount = 0,
  isReconnecting = false,
  plan = null,
}: NavProps) => (
  <nav className={css.root} aria-label="Main">
    {brand}
    {ITEMS.map(({ name, label, icon }) => (
      <Link
        key={name}
        className={css.link}
        href={href(name)}
        {...(name === current && { 'aria-current': 'page' as const })}
      >
        <Icon name={icon} />
        {label}
        {name === 'jobs' && waitingCount > 0 && (
          <span className={css.count}>
            <Chip tone="wait">
              {waitingCount}
              <VisuallyHidden> waiting for you</VisuallyHidden>
            </Chip>
          </span>
        )}
      </Link>
    ))}
    <div className={css.foot}>
      <div className={css.status} role="status">
        {isReconnecting && <span className={css.late}>Reconnecting</span>}
      </div>
      <UsageMeter plan={plan} />
    </div>
  </nav>
);
