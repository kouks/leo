import type { JobSummary, SavedView } from '@leo/core/api';

import { navigate } from '@/navigation';
import type { Option } from '@/ui/options';

import type { DisplayMenuProps } from './DisplayMenu/DisplayMenu';
import { COLUMNS } from './listedJob';
import type { Known, PropertyId } from './properties';
import { BUILT_IN, FINISHED, GROUPINGS, ORDERS, type View } from './view';
import { addressOf, type OpenView } from './viewAddress';
import { propertiesOf, quickChoices, withFilter, withQuick } from './viewChoices';
import { jobsOf } from './viewJobs';
import { fromQuery, isSameView, withChanges } from './viewQuery';
import type { ViewTabsProps } from './ViewTabs/ViewTabs';

/** The views whose counts always show: what goes on, and what waits. */
const COUNTED: readonly string[] = ['active', 'needs-you'];

/** What is open, and the jobs it picks from. */
export type Shown = {
  readonly open: OpenView;
  readonly own: readonly SavedView[];
  readonly jobs: readonly JobSummary[];
  readonly known: Known;
};

export const tabsOf = ({
  open,
  own,
  jobs,
  known,
}: Shown): Pick<ViewTabsProps, 'builtIn' | 'saved' | 'current'> => {
  const tab = (id: string, name: string, view: View) => ({
    id,
    name,
    href: addressOf({ id, saved: view }),
    count: COUNTED.includes(id) ? jobsOf(view, jobs, known).length : undefined,
  });
  return {
    builtIn: BUILT_IN.map(({ id, name, view }) => tab(id, name, view)),
    saved: own.map(({ id, name, query }) => ({
      ...tab(id, name, fromQuery(query)),
      count: id === open.id ? jobsOf(open.saved, jobs, known).length : undefined,
    })),
    current: open.id,
  };
};

const options = (names: Readonly<Record<string, string>>): readonly Option[] =>
  Object.entries(names).map(([id, label]) => ({ id, label }));

const displayOf = (view: View, show: (view: View) => void): DisplayMenuProps => ({
  settings: [
    { id: 'group', label: 'Group by', options: options(GROUPINGS), value: view.group },
    { id: 'order', label: 'Order by', options: options(ORDERS), value: view.order },
    { id: 'finished', label: 'Finished jobs', options: options(FINISHED), value: view.finished },
  ],
  onSetting: (id, value) => {
    show(withChanges(view, new URLSearchParams({ [id]: value })));
  },
  isWaitingOnTop: view.isWaitingOnTop,
  onWaitingOnTop: (isWaitingOnTop) => {
    show({ ...view, isWaitingOnTop });
  },
  // A template's columns are its steps.
  columns: view.group === 'template' ? [] : options(COLUMNS),
  shownColumns: view.columns,
  onColumns: (shown) => {
    show({ ...view, columns: shown as View['columns'] });
  },
});

/** What the filter bar shows of the view, and the address that each change of it leads to. */
export const filtersOf = ({ open, jobs, known }: Shown) => {
  const { view, saved, isBuiltIn } = open;
  const show = (next: View) => {
    navigate(addressOf(open, next));
  };
  return {
    quick: quickChoices(view, jobs, known),
    properties: propertiesOf(view, jobs, known),
    onQuick: (id: string) => {
      show(withQuick(view, id));
    },
    onChoose: (property: string, chosen: readonly string[]) => {
      show(withFilter(view, property as PropertyId, chosen));
    },
    display: displayOf(view, show),
    isChanged: !isSameView(view, saved),
    isBuiltIn,
    onReset: () => {
      show(saved);
    },
  };
};
