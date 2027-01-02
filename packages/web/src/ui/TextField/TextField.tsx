import { Input, TextField as AriaTextField } from 'react-aria-components';

import { type FieldProps, fieldState } from '../field';
import { Field } from '../Field/Field';
import * as css from '../Field/Field.css';

export type TextFieldProps = FieldProps & {
  readonly value: string;
  readonly onChange: (value: string) => void;
  readonly placeholder?: string;
  /** A password's characters are hidden: an integration's token. */
  readonly type?: 'text' | 'password';
  readonly maxLength?: number;
  /** Takes the focus when it appears. */
  readonly autoFocus?: boolean;
};

export const TextField = (props: TextFieldProps) => {
  const { value, onChange, placeholder = '', type = 'text', maxLength, autoFocus = false } = props;
  return (
    <AriaTextField
      className={css.root}
      {...{ value, onChange, type, autoFocus }}
      {...(maxLength !== undefined && { maxLength })}
      {...fieldState(props)}
    >
      <Field {...props}>
        {/* A token is not the owner's password for this page, which a browser would fill in. */}
        <Input
          className={css.input}
          placeholder={placeholder}
          {...(type === 'password' && { autoComplete: 'new-password' })}
        />
      </Field>
    </AriaTextField>
  );
};
