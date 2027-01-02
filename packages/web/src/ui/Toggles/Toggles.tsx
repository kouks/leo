import { type Key, ToggleButton, ToggleButtonGroup } from 'react-aria-components';

import type { Option } from '../options';
import * as css from './Toggles.css';

export type TogglesProps = {
  /** What they are, for screen readers. */
  readonly label: string;
  readonly options: readonly Option[];
  /** The ids of the options that are on. */
  readonly value: readonly string[];
  /** In the order of the options. */
  readonly onChange: (value: readonly string[]) => void;
};

/** Any of a few things, each on or off. */
export const Toggles = ({ label, options, value, onChange }: TogglesProps) => {
  const handleChange = (keys: ReadonlySet<Key>) => {
    onChange(options.flatMap(({ id }) => (keys.has(id) ? [id] : [])));
  };
  return (
    <ToggleButtonGroup
      className={css.root}
      aria-label={label}
      selectionMode="multiple"
      selectedKeys={value}
      onSelectionChange={handleChange}
    >
      {options.map(({ id, label: name }) => (
        <ToggleButton key={id} className={css.toggle} id={id}>
          {name}
        </ToggleButton>
      ))}
    </ToggleButtonGroup>
  );
};
