import {
  Button,
  ListBox,
  ListBoxItem,
  Popover,
  Select as AriaSelect,
  SelectValue,
} from 'react-aria-components';

import { type FieldProps, fieldState } from '../field';
import { Field } from '../Field/Field';
import * as field from '../Field/Field.css';
import { Icon } from '../Icon/Icon';
import type { Option } from '../options';
import * as css from './Select.css';

export type SelectProps = FieldProps & {
  readonly options: readonly Option[];
  /** The option's ID, or null while nothing is chosen. */
  readonly value: string | null;
  readonly onChange: (id: string) => void;
  readonly placeholder?: string;
};

const Item = ({ id, label }: Option) => (
  <ListBoxItem className={css.item} id={id} textValue={label}>
    {({ isSelected }) => (
      <>
        {label}
        {isSelected && <Icon name="check" />}
      </>
    )}
  </ListBoxItem>
);

/** One of a list, picked from a menu. */
export const Select = (props: SelectProps) => {
  const { options, value, onChange, placeholder = 'Choose' } = props;
  const handleChange = (id: unknown) => {
    if (typeof id === 'string') onChange(id);
  };
  return (
    <AriaSelect
      className={field.root}
      {...{ value, placeholder }}
      onChange={handleChange}
      {...fieldState(props)}
    >
      <Field {...props}>
        <Button className={css.trigger}>
          <SelectValue className={css.value}>
            {({ isPlaceholder, selectedText }) => (isPlaceholder ? placeholder : selectedText)}
          </SelectValue>
          <Icon name="chevron" />
        </Button>
      </Field>
      <Popover className={css.menu} offset={4}>
        <ListBox>
          {options.map((option) => (
            <Item key={option.id} {...option} />
          ))}
        </ListBox>
      </Popover>
    </AriaSelect>
  );
};
