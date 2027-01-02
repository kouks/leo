import { DialogTrigger } from 'react-aria-components';

import { Button } from '@/ui/Button/Button';
import { Popover } from '@/ui/Popover/Popover';

import { DisplayMenu, type DisplayMenuProps } from '../DisplayMenu/DisplayMenu';
import { FilterChip } from '../FilterChip/FilterChip';
import { FilterMenu, type FilterMenuProps } from '../FilterMenu/FilterMenu';
import { NameForm } from '../NameForm/NameForm';
import * as css from './FilterBar.css';
import { useFilterBar } from './FilterBar.hooks';

export type FilterBarProps = Omit<FilterMenuProps, 'ref'> & {
  readonly display: DisplayMenuProps;
  /** Whether the view on screen is not what was saved. */
  readonly isChanged: boolean;
  /** Leo's own views stay as they are: saving one makes a new view, which needs a name. */
  readonly isBuiltIn: boolean;
  readonly onReset: () => void;
  readonly onSave: () => void;
  readonly onCreate: (name: string) => void;
};

/** What the view on screen is made of, and the ways to change and keep it. */
export const FilterBar = (props: FilterBarProps) => {
  const { filter, chips, handleReset, handleSave } = useFilterBar(props);
  return (
    <div className={css.root}>
      {chips.map((chip) => (
        <FilterChip key={chip.property.id} {...chip} next={filter} />
      ))}
      <FilterMenu {...props} ref={filter} />
      <div className={css.end}>
        {props.isChanged && (
          <>
            <Button variant="quiet" onPress={handleReset}>
              Reset
            </Button>
            {props.isBuiltIn ? (
              <DialogTrigger>
                <Button>Save view</Button>
                <Popover
                  placement="bottom end"
                  restoreFocus={({ defaultTarget }) => defaultTarget ?? filter.current}
                >
                  <NameForm title="Save view" onSave={props.onCreate} />
                </Popover>
              </DialogTrigger>
            ) : (
              <Button onPress={handleSave}>Save view</Button>
            )}
          </>
        )}
        <DisplayMenu {...props.display} />
      </div>
    </div>
  );
};
