import { useRef } from 'react';
import type { PopoverProps } from 'react-aria-components';

import type { FilterBarProps } from './FilterBar';

export const useFilterBar = (props: FilterBarProps) => {
  const { properties, onChoose, onReset, onSave, onCreate } = props;
  /** It stays when a chip or "Reset" goes, and takes the focus. */
  const filter = useRef<HTMLButtonElement>(null);
  /** Once there is a name the view gets saved, and "Save view" goes. */
  const isNamed = useRef(false);
  const afterNaming: PopoverProps['restoreFocus'] = ({ defaultTarget }) =>
    (isNamed.current ? null : defaultTarget) ?? filter.current;
  const andStay = (action: () => void) => () => {
    action();
    filter.current?.focus();
  };
  return {
    filter,
    chips: properties
      .filter(({ chosen }) => chosen.length > 0)
      .map((property) => ({
        property,
        onChoose: (chosen: readonly string[]) => {
          onChoose(property.id, chosen);
        },
      })),
    handleReset: andStay(onReset),
    handleSave: andStay(onSave),
    afterNaming,
    handleCreate: (name: string) => {
      isNamed.current = true;
      onCreate(name);
    },
  };
};
