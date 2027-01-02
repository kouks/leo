import { useRef } from 'react';

import type { FoundInput } from '@leo/core/integration';

import { aboutOf, type InputFieldProps, NOTHING } from '../given';
import { useSearch } from '../useSearch';

/** One of them, and the way to be rid of it. */
export type Chosen = FoundInput & { readonly onRemove: () => void };

export const useManyInput = (props: InputFieldProps) => {
  const { input, given, onChange } = props;
  const { onOpenChange, ...list } = useSearch(input.type);
  const add = useRef<HTMLButtonElement>(null);
  const choose = (keys: readonly unknown[]) => {
    const known = [...given.found, ...list.found];
    const found = keys.flatMap((key) => known.find(({ ref }) => ref === key) ?? []);
    onChange({ ...NOTHING, found });
  };
  const keys = given.found.map(({ ref }) => ref);
  return {
    add,
    about: aboutOf(props),
    list: { ...list, label: input.label },
    select: { value: keys, onOpenChange, onChange: choose },
    chosen: given.found.map((each): Chosen => ({
      ...each,
      onRemove: () => {
        choose(keys.filter((key) => key !== each.ref));
        // Its own button is gone.
        add.current?.focus();
      },
    })),
  };
};
