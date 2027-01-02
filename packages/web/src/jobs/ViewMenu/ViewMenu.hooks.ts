import { useRef, useState } from 'react';
import type { Key } from 'react-aria-components';

import type { ViewMenuProps } from './ViewMenu';

/** What the menu leads to, in a popover of its own. */
type Next = 'rename' | 'delete';

export const useViewMenu = ({ onRename, onDelete }: ViewMenuProps) => {
  const button = useRef<HTMLButtonElement>(null);
  const [next, setNext] = useState<Next | null>(null);
  const handleShut = () => {
    setNext(null);
  };
  const popover = (which: Next) => ({
    triggerRef: button,
    isOpen: next === which,
    onOpenChange: handleShut,
  });
  return {
    button,
    handleAction: (key: Key) => {
      setNext(key === 'delete' ? 'delete' : 'rename');
    },
    rename: popover('rename'),
    handleRename: (name: string) => {
      handleShut();
      onRename(name);
    },
    sure: popover('delete'),
    handleDelete: () => {
      handleShut();
      onDelete();
    },
    handleKeep: handleShut,
  };
};
