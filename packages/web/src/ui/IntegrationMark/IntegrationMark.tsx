import { markOf } from '../integrationMarks';
import * as css from './IntegrationMark.css';

export type IntegrationMarkProps = {
  /** The integration's id: `linear`. */
  readonly id: string;
  readonly size?: 'small' | 'large';
};

/** An integration's mark, or the first letter of its name. The name has to stand beside it. */
export const IntegrationMark = ({ id, size = 'small' }: IntegrationMarkProps) => {
  const { name, path } = markOf(id);
  return (
    <span className={css.sizes[size]} aria-hidden="true">
      {path === null ? (
        name.charAt(0)
      ) : (
        <svg className={css.mark} viewBox="0 0 24 24">
          <path d={path} />
        </svg>
      )}
    </span>
  );
};
