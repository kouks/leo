import type { Step } from '@leo/core/step';

import { Icon } from '../Icon/Icon';
import * as css from './KindBadge.css';

export type KindBadgeProps = { readonly type: Step['type'] };

/** A step's type. The owner's own step, `human`, is called "you". */
export const KindBadge = ({ type }: KindBadgeProps) => {
  const kind = type === 'human' ? 'you' : type;
  return (
    <span className={css.kinds[kind]} role="img" aria-label={kind} title={kind}>
      <Icon name={kind} />
    </span>
  );
};
