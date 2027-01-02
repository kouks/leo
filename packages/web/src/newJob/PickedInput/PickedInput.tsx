import { Button, Select, SelectValue } from 'react-aria-components';

import { fieldState } from '@/ui/field';
import { Field } from '@/ui/Field/Field';
import { root } from '@/ui/Field/Field.css';
import { Icon } from '@/ui/Icon/Icon';
import { trigger, value } from '@/ui/Select/Select.css';

import { FoundList } from '../FoundList/FoundList';
import type { InputFieldProps } from '../given';
import * as css from './PickedInput.css';
import { usePickedInput } from './PickedInput.hooks';

export type PickedInputProps = InputFieldProps;

/** An input that the owner picks from what Leo finds: a repository. */
export const PickedInput = (props: PickedInputProps) => {
  const { about, title, list, select } = usePickedInput(props);
  return (
    <Select className={root} allowsEmptyCollection {...select} {...fieldState(about)}>
      <Field {...about}>
        <Button className={trigger}>
          <SelectValue className={value}>
            {() => (title === undefined ? 'Choose' : <span className={css.chosen}>{title}</span>)}
          </SelectValue>
          <Icon name="chevron" />
        </Button>
      </Field>
      <FoundList {...list} />
    </Select>
  );
};
