import type { Ref } from 'react';
import {
  Autocomplete,
  Header,
  Input,
  Menu,
  MenuItem,
  MenuSection,
  MenuTrigger,
  SearchField,
  SubmenuTrigger,
} from 'react-aria-components';

import { Button } from '@/ui/Button/Button';
import { Icon } from '@/ui/Icon/Icon';
import { Popover } from '@/ui/Popover/Popover';
import { find, none } from '@/ui/Popover/Popover.css';

import { ChoiceMenu } from '../ChoiceMenu/ChoiceMenu';
import type { Choice, Property } from '../choices';
import * as css from './FilterMenu.css';
import { useFilterMenu } from './FilterMenu.hooks';

export type FilterMenuProps = {
  /** Filters that are often wanted, a press away. */
  readonly quick: readonly Choice[];
  readonly properties: readonly Property[];
  readonly onQuick: (id: string) => void;
  /** The values of a property to let through now. */
  readonly onChoose: (property: string, chosen: readonly string[]) => void;
  /** Its button. */
  readonly ref?: Ref<HTMLButtonElement>;
};

const quickRow = ({ id, label, count }: Choice) => (
  <MenuItem key={id} className={css.row} id={id} textValue={label}>
    {label} <span className={css.count}>{count}</span>
  </MenuItem>
);

const propertyRow = (property: Property, onChoose: FilterMenuProps['onChoose']) => (
  <SubmenuTrigger key={property.id}>
    <MenuItem className={css.row} id={property.id} textValue={property.name}>
      {property.name}
      <span className={css.next}>
        <Icon name="next" />
      </span>
    </MenuItem>
    <Popover>
      <ChoiceMenu
        property={property}
        onChoose={(chosen) => {
          onChoose(property.id, chosen);
        }}
      />
    </Popover>
  </SubmenuTrigger>
);

/** Adds filters: a quick one, or the values of a property from a second list. */
export const FilterMenu = (props: FilterMenuProps) => {
  const { contains, named, handleQuick } = useFilterMenu(props);
  const { quick, onChoose, ref } = props;
  return (
    <MenuTrigger>
      <Button ref={ref} icon="plus" variant="quiet">
        Filter
      </Button>
      <Popover>
        <Autocomplete filter={contains}>
          <SearchField aria-label="Find a filter" autoFocus>
            <Input className={find} placeholder="Filter by" />
          </SearchField>
          <Menu
            className={css.root}
            aria-label="Filter"
            onAction={handleQuick}
            renderEmptyState={() => <p className={none}>No match</p>}
          >
            <MenuSection>
              <Header className={css.heading}>Quick</Header>
              {quick.map(quickRow)}
            </MenuSection>
            <MenuSection className={css.properties} aria-label="Properties">
              {named.map((property) => propertyRow(property, onChoose))}
            </MenuSection>
          </Menu>
        </Autocomplete>
      </Popover>
    </MenuTrigger>
  );
};
