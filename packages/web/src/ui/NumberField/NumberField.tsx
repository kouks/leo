import { Input, NumberField as AriaNumberField } from 'react-aria-components';

import { type FieldProps, fieldState } from '../field';
import { Field } from '../Field/Field';
import * as css from '../Field/Field.css';

export type NumberFieldProps = FieldProps & {
  readonly value: number;
  /** Called once the owner is done typing, with a number between the two limits. */
  readonly onChange: (value: number) => void;
  readonly minValue: number;
  readonly maxValue: number;
};

/** A whole number. The arrow keys change it by one, and emptied it goes back to what it was. */
export const NumberField = (props: NumberFieldProps) => {
  const { value, onChange, minValue, maxValue } = props;
  const handleChange = (next: number) => {
    if (!Number.isNaN(next)) onChange(next);
  };
  return (
    <AriaNumberField
      className={css.root}
      {...{ value, minValue, maxValue }}
      step={1}
      isWheelDisabled
      onChange={handleChange}
      {...fieldState(props)}
    >
      <Field {...props}>
        <Input className={css.input} />
      </Field>
    </AriaNumberField>
  );
};
