import { buttonLook } from '../buttonLook';
import type { ButtonProps } from './Button';

/** A disabled button does nothing but keeps its focus, so its reason can be read by keyboard. */
export const useButton = (props: ButtonProps) => {
  const { type = 'button', onPress, autoFocus = false, disabledReason } = props;
  const isDisabled = disabledReason !== undefined;
  const handlePress = () => {
    if (!isDisabled) onPress?.();
  };
  return {
    button: {
      ...buttonLook(props),
      type: isDisabled ? 'button' : type,
      onPress: handlePress,
      autoFocus,
      ...(isDisabled && { 'aria-disabled': true }),
    } as const,
  };
};
