import { TextArea as AriaTextArea, TextField } from 'react-aria-components';

import { type FieldProps, fieldState } from '../field';
import { Field } from '../Field/Field';
import * as field from '../Field/Field.css';
import * as css from './TextArea.css';

export type TextAreaProps = FieldProps & {
  readonly value: string;
  readonly onChange: (value: string) => void;
  readonly placeholder?: string;
  readonly rows?: number;
};

export const TextArea = (props: TextAreaProps) => {
  const { value, onChange, placeholder, rows = 2 } = props;
  return (
    <TextField className={field.root} {...{ value, onChange }} {...fieldState(props)}>
      <Field {...props}>
        <AriaTextArea className={css.area} {...{ placeholder, rows }} />
      </Field>
    </TextField>
  );
};
