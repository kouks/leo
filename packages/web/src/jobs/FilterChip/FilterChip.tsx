import type { RefObject } from 'react';
import { Button, MenuTrigger } from 'react-aria-components';

import { Icon } from '@/ui/Icon/Icon';
import { Popover } from '@/ui/Popover/Popover';

import type { Property } from '../choices';
import { ChoiceMenu } from '../ChoiceMenu/ChoiceMenu';
import * as css from './FilterChip.css';

export type FilterChipProps = {
  readonly property: Property;
  /** Without any the filter is gone, and the chip with it. */
  readonly onChoose: (chosen: readonly string[]) => void;
  /** What takes the focus when the chip is gone. */
  readonly next: RefObject<HTMLButtonElement | null>;
};

/** A filter: what it is about, the values it lets through, and the way to be rid of it. */
export const FilterChip = ({ property, onChoose, next }: FilterChipProps) => {
  const { name, choices, chosen } = property;
  const handleRemove = () => {
    onChoose([]);
    next.current?.focus();
  };
  return (
    <div className={css.root} role="group" aria-label={name}>
      <span className={css.name}>{name}</span>
      <MenuTrigger>
        <Button className={css.values}>
          {choices.flatMap(({ id, label }) => (chosen.includes(id) ? [label] : [])).join(', ')}
        </Button>
        <Popover restoreFocus={({ defaultTarget }) => defaultTarget ?? next.current}>
          <ChoiceMenu property={property} onChoose={onChoose} />
        </Popover>
      </MenuTrigger>
      <Button className={css.remove} aria-label="Remove filter" onPress={handleRemove}>
        <Icon name="close" />
      </Button>
    </div>
  );
};
