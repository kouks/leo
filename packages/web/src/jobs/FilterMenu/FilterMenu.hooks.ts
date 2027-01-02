import { type Key, useFilter } from 'react-aria-components';

import type { FilterMenuProps } from './FilterMenu';

export const useFilterMenu = ({ properties, onQuick }: FilterMenuProps) => {
  const { contains } = useFilter({ sensitivity: 'base' });
  return {
    contains,
    named: properties.filter(({ isQuickOnly = false }) => !isQuickOnly),
    handleQuick: (id: Key) => {
      onQuick(String(id));
    },
  };
};
