import type { PlanUsage } from '@leo/core/executor';

import * as css from './UsageMeter.css';
import { useUsageMeter } from './UsageMeter.hooks';

export type UsageMeterProps = {
  /** Null when nobody knows. */
  readonly plan: PlanUsage | null;
};

/** Where the owner's Claude plan stands, as far as Claude Code has said. */
export const UsageMeter = (props: UsageMeterProps) => {
  const { words, percent } = useUsageMeter(props);
  return (
    words !== null && (
      <div className={css.root}>
        {words}
        {percent !== null && (
          <div className={css.meter} role="img" aria-label={`Plan usage ${percent} percent`}>
            <div className={css.fill} style={{ width: `${percent}%` }} />
          </div>
        )}
      </div>
    )
  );
};
