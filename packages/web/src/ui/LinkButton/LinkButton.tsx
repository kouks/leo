import { Link } from 'react-aria-components';

import { type ButtonLook, buttonLook } from '../buttonLook';
import { Icon } from '../Icon/Icon';

export type LinkButtonProps = ButtonLook & { readonly href: string };

/** A link that looks like a button, for going somewhere: "New job". */
export const LinkButton = (props: LinkButtonProps) => (
  <Link {...buttonLook(props)} href={props.href}>
    {props.icon !== undefined && <Icon name={props.icon} />}
    {props.children}
  </Link>
);
