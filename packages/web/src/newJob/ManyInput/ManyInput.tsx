import { Button as AriaButton, Select, SelectValue } from 'react-aria-components';

import { Button } from '@/ui/Button/Button';
import { fieldState } from '@/ui/field';
import { Field } from '@/ui/Field/Field';
import * as field from '@/ui/Field/Field.css';
import { Icon } from '@/ui/Icon/Icon';
import { TextLink } from '@/ui/TextLink/TextLink';

import { FoundList } from '../FoundList/FoundList';
import type { InputFieldProps } from '../given';
import * as css from './ManyInput.css';
import { type Chosen, useManyInput } from './ManyInput.hooks';

export type ManyInputProps = InputFieldProps;

const chip = ({ ref, title, url, onRemove }: Chosen) => (
  <li key={ref} className={css.chip}>
    <span className={css.title}>
      <TextLink href={url}>{title}</TextLink>
    </span>
    {/* The select takes every button in it for its own, but for one without a slot. */}
    <AriaButton
      slot={null}
      className={css.remove}
      aria-label={`Remove ${title}`}
      onPress={onRemove}
    >
      <Icon name="close" />
    </AriaButton>
  </li>
);

/** An input that takes any number of things: the pages that the agents read first. */
export const ManyInput = (props: ManyInputProps) => {
  const { add, about, chosen, list, select } = useManyInput(props);
  return (
    <Select
      className={field.root}
      selectionMode="multiple"
      allowsEmptyCollection
      {...select}
      {...fieldState(about)}
    >
      <Field {...about}>
        <div className={css.root}>
          {chosen.length > 0 && (
            <ul className={css.chosen} aria-label={about.label}>
              {chosen.map(chip)}
            </ul>
          )}
          <Button ref={add} icon="plus" variant="quiet">
            <SelectValue>{() => 'Add'}</SelectValue>
          </Button>
        </div>
      </Field>
      <FoundList {...list} />
    </Select>
  );
};
