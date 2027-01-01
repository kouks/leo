import type { Spec } from '@leo/core/api';

import * as css from './SpecText.css';

export type SpecTextProps = { readonly spec: Spec };

/** What a job sets out to build. */
export const SpecText = ({ spec: { lead, points } }: SpecTextProps) => (
  <div className={css.root}>
    {lead !== '' && <p>{lead}</p>}
    {points.length > 0 && (
      <ul>
        {points.map((point) => (
          <li key={point} className={css.point}>
            {point}
          </li>
        ))}
      </ul>
    )}
  </div>
);
