import { Link, VisuallyHidden } from 'react-aria-components';

import { Icon } from '../Icon/Icon';
import type { IconName } from '../iconPaths';
import { markOf } from '../integrationMarks';
import { linkTo } from '../linkTo';
import * as css from './Pill.css';

export type PillProps = {
  readonly label: string;
  /** What the thing is known by, before its label: `LIN-455`. */
  readonly reference?: string | undefined;
  readonly icon?: IconName;
  /** The id of the integration the thing is in: `linear`. Shows as its mark. */
  readonly integration?: string | undefined;
  /** The thing's page. One outside Leo opens in a new tab. */
  readonly href?: string | undefined;
};

const badgeOf = (integration: string) => {
  const { name, path } = markOf(integration);
  return (
    <span className={css.badge} aria-hidden="true">
      {path === null ? (
        name.charAt(0)
      ) : (
        <svg width="12" height="12" viewBox="0 0 24 24">
          <path d={path} />
        </svg>
      )}
    </span>
  );
};

/** Something with a page of its own, in Leo or outside it. All of the pill is the link there. */
export const Pill = ({ label, reference, icon, integration, href }: PillProps) => {
  const content = (
    <>
      {icon !== undefined && (
        <span className={css.icon}>
          <Icon name={icon} />
        </span>
      )}
      {integration !== undefined && badgeOf(integration)}
      <span className={css.words}>
        {integration !== undefined && (
          <VisuallyHidden elementType="span">{markOf(integration).name}: </VisuallyHidden>
        )}
        {reference !== undefined && (
          <>
            <b className={css.reference}>{reference}</b>{' '}
          </>
        )}
        <span className={css.label}>{label}</span>
      </span>
    </>
  );
  if (href === undefined) return <span className={css.root}>{content}</span>;
  return (
    <Link className={css.link} {...linkTo(href)}>
      {content}
    </Link>
  );
};
