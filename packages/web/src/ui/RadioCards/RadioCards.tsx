import { RadioButton, RadioField, RadioGroup } from 'react-aria-components';

import { type FieldProps, fieldState } from '../field';
import { Field } from '../Field/Field';
import * as field from '../Field/Field.css';
import type { Option } from '../options';
import * as css from './RadioCards.css';

export type RadioCardsProps = FieldProps & {
  readonly options: readonly Option[];
  /** The option's ID. */
  readonly value: string;
  readonly onChange: (id: string) => void;
};

/** One of a few, all in sight: the template of a new job. */
export const RadioCards = (props: RadioCardsProps) => {
  const { options, value, onChange } = props;
  return (
    <RadioGroup
      className={field.root}
      orientation="horizontal"
      {...{ value, onChange }}
      {...fieldState(props)}
    >
      <Field {...props}>
        <div className={css.cards}>
          {options.map(({ id, label }) => (
            <RadioField key={id} className={css.option} value={id}>
              <RadioButton className={css.card}>
                <span className={css.dot} />
                {label}
              </RadioButton>
            </RadioField>
          ))}
        </div>
      </Field>
    </RadioGroup>
  );
};
