import { useRef } from 'react';

import type { FilterBarProps } from './FilterBar';

export const useFilterBar = ({ properties, onChoose, onReset, onSave }: FilterBarProps) => {
  /** It stays when a chip or "Reset" goes, and takes the focus. */
  const filter = useRef<HTMLButtonElement>(null);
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
  };
};
