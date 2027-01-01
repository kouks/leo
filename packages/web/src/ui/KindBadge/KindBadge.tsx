import type { Step } from '@leo/core/step';

import { Icon } from '../Icon/Icon';
import * as css from './KindBadge.css';

export type KindBadgeProps = {
  readonly type: Step['type'];
  /** For a step that has yet to come. */
  readonly isFaint?: boolean;
};

/** A step's type. The owner's own step, `human`, is called "you". */
export const KindBadge = ({ type, isFaint = false }: KindBadgeProps) => {
  const kind = type === 'human' ? 'you' : type;
  return (
    <span
      className={isFaint ? css.faint : css.kinds[kind]}
      role="img"
      aria-label={kind}
      title={kind}
    >
      <Icon name={kind} />
    </span>
  );
};
