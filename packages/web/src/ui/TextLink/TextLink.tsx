import { Link } from 'react-aria-components';

import { linkTo } from '../linkTo';
import * as css from './TextLink.css';

export type TextLinkProps = {
  readonly children: string;
  /** Without one it is plain text. One outside Leo opens in a new tab. */
  readonly href?: string | undefined;
};

/** Something with a page of its own, named inside a line or a table. On its own it is a `Pill`. */
export const TextLink = ({ children, href }: TextLinkProps) =>
  href === undefined ? (
    children
  ) : (
    <Link className={css.root} {...linkTo(href)}>
      {children}
    </Link>
  );
