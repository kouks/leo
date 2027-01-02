import {
  Button,
  ListBox,
  ListBoxItem,
  Select as AriaSelect,
  SelectValue,
} from 'react-aria-components';

import { type FieldProps, fieldState } from '../field';
import { Field } from '../Field/Field';
import * as field from '../Field/Field.css';
import { Icon } from '../Icon/Icon';
import type { Option } from '../options';
import { Popover } from '../Popover/Popover';
import * as css from './Select.css';

export type SelectProps = FieldProps & {
  readonly options: readonly Option[];
  /** The option's ID, or null while nothing is chosen. */
  readonly value: string | null;
  readonly onChange: (id: string) => void;
  readonly placeholder?: string;
  /** Puts the label beside it. */
  readonly isInline?: boolean;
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
  const { options, value, onChange, placeholder = 'Choose', isInline = false } = props;
  const handleChange = (id: unknown) => {
    if (typeof id === 'string') onChange(id);
  };
  return (
    <AriaSelect
      className={isInline ? field.inline : field.root}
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
      <Popover>
        <ListBox>
          {options.map((option) => (
            <Item key={option.id} {...option} />
          ))}
        </ListBox>
      </Popover>
    </AriaSelect>
  );
};
