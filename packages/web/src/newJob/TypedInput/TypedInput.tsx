import { VisuallyHidden } from 'react-aria-components';

import { TextField } from '@/ui/TextField/TextField';

import type { InputFieldProps } from '../given';
import * as css from './TypedInput.css';
import { useTypedInput } from './TypedInput.hooks';

export type TypedInputProps = InputFieldProps;

/** An input whose ID the owner types. What it stands for shows under it. */
export const TypedInput = (props: TypedInputProps) => {
  const { field, news } = useTypedInput(props);
  return (
    <div className={css.root}>
      <TextField {...field} />
      {/* A screen reader says what is under a field on the way into it, and not when it changes. */}
      <VisuallyHidden role="status">{news}</VisuallyHidden>
    </div>
  );
};
