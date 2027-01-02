import { COLUMNS } from './listedJob';
import { PROPERTIES, type PropertyId } from './properties';
import { ACTIVE, ALL, BUILT_IN, FINISHED, GROUPINGS, ORDERS, type View } from './view';

/** A view as an address has it: its words for each key. */
type Words = Readonly<Record<string, readonly string[]>>;

const PROPERTY_IDS = Object.keys(PROPERTIES) as PropertyId[];

/** The words that a key can have. For one without any, every word will do. */
const KNOWN: Readonly<Record<string, readonly string[] | undefined>> = {
  ...Object.fromEntries(
    PROPERTY_IDS.map((id) => [id, PROPERTIES[id].values?.map((value) => value.id)]),
  ),
  group: Object.keys(GROUPINGS),
  order: Object.keys(ORDERS),
  finished: Object.keys(FINISHED),
  top: ['yes', 'no'],
  columns: Object.keys(COLUMNS),
};

const wordsOf = ({ filters, group, order, finished, isWaitingOnTop, columns }: View): Words => ({
  ...Object.fromEntries(PROPERTY_IDS.map((id) => [id, filters[id] ?? []])),
  group: [group],
  order: [order],
  finished: [finished],
  top: [isWaitingOnTop ? 'yes' : 'no'],
  columns,
});

const wordOf = <T extends string>(words: Words, key: string, otherwise: T): T =>
  (words[key]?.[0] ?? otherwise) as T;

const viewOf = (words: Words): View => {
  const filters = PROPERTY_IDS.map((id) => [id, words[id] ?? []] as const);
  return {
    filters: Object.fromEntries(filters.filter(([, chosen]) => chosen.length > 0)),
    group: wordOf(words, 'group', ALL.group),
    order: wordOf(words, 'order', ALL.order),
    finished: wordOf(words, 'finished', ALL.finished),
    isWaitingOnTop: words['top']?.[0] === 'yes',
    columns: (words['columns'] ?? []) as View['columns'],
  };
};

/** In any order: it means nothing. */
const isSame = (a: readonly string[], b: readonly string[]): boolean =>
  a.length === b.length && a.every((word) => b.includes(word));

/** What a view has that another has not, for an address. A key without a word has no values left. */
export const changesOf = (view: View, from: View): URLSearchParams => {
  const before = wordsOf(from);
  const changes = Object.entries(wordsOf(view)).filter(
    ([key, words]) => !isSame(words, before[key] ?? []),
  );
  return new URLSearchParams(
    changes.flatMap(([key, words]) =>
      (words.length === 0 ? [''] : words).map((word) => [key, word]),
    ),
  );
};

/** The words of a key that mean something. Null if the address has none. */
const wordsIn = (query: URLSearchParams, key: string): readonly string[] | null => {
  const given = query.getAll(key);
  const known = KNOWN[key];
  const words = new Set(given.filter((word) => word !== '' && (known?.includes(word) ?? true)));
  return words.size > 0 || given.includes('') ? [...words] : null;
};

/** A view with the changes that an address has. */
export const withChanges = (from: View, query: URLSearchParams): View =>
  viewOf(
    Object.fromEntries(
      Object.entries(wordsOf(from)).map(([key, words]) => [key, wordsIn(query, key) ?? words]),
    ),
  );

export const isSameView = (a: View, b: View): boolean => changesOf(a, b).size === 0;

/** A whole view for an address. One of Leo's own is just its name. */
export const toQuery = (view: View): string => {
  const builtIn = BUILT_IN.find((each) => isSameView(each.view, view));
  return builtIn === undefined ? changesOf(view, ALL).toString() : `view=${builtIn.id}`;
};

/** The view that an address describes. Without anything that means something, it is Active. */
export const fromQuery = (text: string): View => {
  const query = new URLSearchParams(text);
  const builtIn = BUILT_IN.find(({ id }) => id === query.get('view'));
  const view = withChanges(builtIn?.view ?? ALL, query);
  return builtIn === undefined && isSameView(view, ALL) ? ACTIVE : view;
};
