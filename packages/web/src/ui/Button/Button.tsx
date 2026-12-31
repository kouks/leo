import { Button as AriaButton } from 'react-aria-components';

import type { ButtonLook } from '../buttonLook';
import { Icon } from '../Icon/Icon';
import { Tooltip } from '../Tooltip/Tooltip';
import { useButton } from './Button.hooks';

export type ButtonProps = ButtonLook & {
  readonly type?: 'button' | 'submit';
  readonly onPress?: () => void;
  /** Disables the button and says why. */
  readonly disabledReason?: string;
};

export const Button = (props: ButtonProps) => {
  const { button } = useButton(props);
  const element = (
    <AriaButton {...button}>
      {props.icon !== undefined && <Icon name={props.icon} />}
      {props.children}
    </AriaButton>
  );
  if (props.disabledReason === undefined) return element;
  return <Tooltip content={props.disabledReason}>{element}</Tooltip>;
};
