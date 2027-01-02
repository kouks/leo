import { aboutOf, type InputFieldProps, NOTHING } from '../given';
import { useSearch } from '../useSearch';

export const usePickedInput = (props: InputFieldProps) => {
  const { input, given, onChange } = props;
  const { onOpenChange, ...list } = useSearch(input.type);
  const [chosen] = given.found;
  return {
    about: aboutOf(props),
    title: chosen?.title,
    list: { ...list, label: input.label },
    select: {
      value: chosen?.ref ?? null,
      onOpenChange,
      // shortcut: one that is not required can't be emptied again. Add a way once a template has one.
      onChange: (key: unknown) => {
        const next = list.found.find(({ ref }) => ref === key);
        if (next !== undefined) onChange({ ...NOTHING, found: [next] });
      },
    },
  };
};
