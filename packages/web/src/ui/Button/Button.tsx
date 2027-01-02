import type { Ref } from 'react';
import { Button as AriaButton } from 'react-aria-components';

import type { ButtonLook } from '../buttonLook';
import { Icon } from '../Icon/Icon';
import { Tooltip } from '../Tooltip/Tooltip';
import { useButton } from './Button.hooks';

export type ButtonProps = ButtonLook & {
  readonly ref?: Ref<HTMLButtonElement> | undefined;
  readonly type?: 'button' | 'submit';
  readonly onPress?: () => void;
  /** Takes the focus when it appears, in place of what the owner pressed. */
  readonly autoFocus?: boolean;
  /** For a button that opens something on the page: whether that is open. */
  readonly isExpanded?: boolean;
  /** Disables the button and says why. */
  readonly disabledReason?: string;
};

export const Button = (props: ButtonProps) => {
  const { button } = useButton(props);
  // The tooltip is always around it: a button that turned into another one would lose the focus.
  return (
    <Tooltip content={props.disabledReason}>
      <AriaButton ref={props.ref} {...button}>
        {props.icon !== undefined && <Icon name={props.icon} />}
        {props.children}
      </AriaButton>
    </Tooltip>
  );
};
