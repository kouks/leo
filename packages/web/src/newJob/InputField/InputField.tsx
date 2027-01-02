import type { InputFieldProps as Props } from '../given';
import { ManyInput } from '../ManyInput/ManyInput';
import { PickedInput } from '../PickedInput/PickedInput';
import { TypedInput } from '../TypedInput/TypedInput';

export type InputFieldProps = Props;

/** Something that a job is given, in the way that fits what it is. */
export const InputField = (props: InputFieldProps) => {
  const { isMany, isTyped } = props.input;
  if (isMany) return <ManyInput {...props} />;
  return isTyped ? <TypedInput {...props} /> : <PickedInput {...props} />;
};
