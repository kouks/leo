import { Menu, MenuItem, type Selection } from 'react-aria-components';

import { Icon } from '@/ui/Icon/Icon';

import type { Property } from '../choices';
import * as css from './ChoiceMenu.css';

export type ChoiceMenuProps = {
  readonly property: Property;
  /** The ids of the values to let through now, in the menu's order. */
  readonly onChoose: (chosen: readonly string[]) => void;
};

/** The values of a property, to tick. It stays open, for the next one. */
export const ChoiceMenu = ({ property, onChoose }: ChoiceMenuProps) => {
  const { name, choices, chosen } = property;
  const handleChange = (keys: Selection) => {
    onChoose(choices.flatMap(({ id }) => (keys === 'all' || keys.has(id) ? [id] : [])));
  };
  return (
    <Menu
      className={css.root}
      aria-label={name}
      selectionMode="multiple"
      selectedKeys={chosen}
      onSelectionChange={handleChange}
      shouldCloseOnSelect={false}
    >
      {choices.map(({ id, label, count }) => (
        <MenuItem key={id} className={css.choice} id={id} textValue={label}>
          <span className={css.box}>
            <Icon name="check" />
          </span>
          <span className={css.label}>{label}</span> <span className={css.count}>{count}</span>
        </MenuItem>
      ))}
    </Menu>
  );
};
