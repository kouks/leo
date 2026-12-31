import { ICON_PATHS, type IconName } from '../iconPaths';
import * as css from './Icon.css';

export type IconProps = { readonly name: IconName };

/** Always decoration: the control or the text beside it says what it means. */
export const Icon = ({ name }: IconProps) => (
  <svg className={css.root} aria-hidden="true" width="16" height="16" viewBox="0 0 16 16">
    <path d={ICON_PATHS[name]} />
  </svg>
);
