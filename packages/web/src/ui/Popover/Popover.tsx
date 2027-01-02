import { Popover as AriaPopover, type PopoverProps as Props } from 'react-aria-components';

import * as css from './Popover.css';

export type PopoverProps = Omit<Props, 'className'>;

/** What floats over the page beside the button that opens it: a menu, a short form. */
export const Popover = (props: PopoverProps) => (
  <AriaPopover offset={4} {...props} className={css.root} />
);
