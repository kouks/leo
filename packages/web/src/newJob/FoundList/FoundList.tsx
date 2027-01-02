import { Autocomplete, Input, ListBox, ListBoxItem, SearchField } from 'react-aria-components';

import type { FoundInput } from '@leo/core/integration';

import { Icon } from '@/ui/Icon/Icon';
import { Popover } from '@/ui/Popover/Popover';
import { find, none } from '@/ui/Popover/Popover.css';
import { item } from '@/ui/Select/Select.css';

import * as css from './FoundList.css';

export type FoundListProps = {
  /** What is looked for: "Notion pages". */
  readonly label: string;
  readonly words: string;
  readonly onWords: (words: string) => void;
  readonly found: readonly FoundInput[];
  /** What there is to say when nothing is found. */
  readonly note: string;
};

const row = ({ ref, title }: FoundInput) => (
  <ListBoxItem key={ref} className={item} id={ref} textValue={title}>
    {({ isSelected }) => (
      <>
        {title}
        {isSelected && <Icon name="check" />}
      </>
    )}
  </ListBoxItem>
);

/** The menu of a select whose options Leo has to look for. */
export const FoundList = ({ label, words, onWords, found, note }: FoundListProps) => (
  <Popover>
    <Autocomplete inputValue={words} onInputChange={onWords}>
      <SearchField aria-label={`Find ${label}`} autoFocus>
        <Input className={find} placeholder="Search" />
      </SearchField>
      <ListBox className={css.root} renderEmptyState={() => <p className={none}>{note}</p>}>
        {found.map(row)}
      </ListBox>
    </Autocomplete>
  </Popover>
);
