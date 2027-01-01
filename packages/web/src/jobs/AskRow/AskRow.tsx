import { Link } from 'react-aria-components';

import type { AskSummary } from '@leo/core/api';

import { Chip } from '@/ui/Chip/Chip';
import { Icon } from '@/ui/Icon/Icon';

import { KINDS } from '../jobStatus';
import * as css from './AskRow.css';

export type AskRowProps = AskSummary & {
  /** The job and its step: "CSV export · Spec". */
  readonly where: string;
  /** How long it has waited: "2 min". */
  readonly ago: string;
  readonly href: string;
};

/** Something that waits for the owner. All of the row is one link to its job. */
export const AskRow = ({ kind, ask, where, ago, href }: AskRowProps) => (
  <Link className={css.root} href={href}>
    <span className={css.kind}>
      <Chip tone="wait">{KINDS[kind]}</Chip>
    </span>
    <span className={css.ask}>{ask}</span>
    <span className={css.where}>{where}</span>
    <span className={css.ago}>{ago}</span>
    <span className={css.next}>
      <Icon name="next" />
    </span>
  </Link>
);
