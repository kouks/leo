import type { JobSummary } from '@leo/core/api';

import type { Choice, Property } from './choices';
import { type Known, named, PROPERTIES, type PropertyId } from './properties';
import { OVER, type View } from './view';
import { jobsOf } from './viewJobs';

/** What the Filter menu's quick filters choose. */
const QUICK = [
  { id: 'needs-you', label: 'Needs you', property: 'needs', chosen: ['you'] },
  { id: 'sent-back', label: 'Sent back', property: 'rounds', chosen: ['2'] },
  {
    id: 'not-done',
    label: 'Failed or stopped',
    property: 'status',
    chosen: ['failed', 'stopped'],
  },
  { id: 'changed-today', label: 'Changed today', property: 'changed', chosen: ['today'] },
] as const satisfies readonly {
  readonly id: string;
  readonly label: string;
  readonly property: PropertyId;
  readonly chosen: readonly string[];
}[];

/** The view with other values for a property. None at all drops the filter. */
export const withFilter = (view: View, id: PropertyId, chosen: readonly string[]): View => {
  // Who asks for failed jobs wants to see them, also in a view that hides what is over.
  const isHidden =
    id === 'status' && view.finished === 'hide' && chosen.some((each) => OVER.includes(each));
  return {
    ...view,
    filters: { ...view.filters, [id]: chosen },
    finished: isHidden ? 'all' : view.finished,
  };
};

/** The view with a quick filter. */
export const withQuick = (view: View, id: string): View => {
  const quick = QUICK.find((each) => each.id === id);
  return quick === undefined ? view : withFilter(view, quick.property, quick.chosen);
};

/** The quick filters, each with how many jobs the view would show with it. */
export const quickChoices = (
  view: View,
  jobs: readonly JobSummary[],
  known: Known,
): readonly Choice[] =>
  QUICK.map(({ id, label }) => ({
    id,
    label,
    count: jobsOf(withQuick(view, id), jobs, known).length,
  }));

/**
 * What the view can be filtered by: the values that some job has, and those already chosen. Each
 * has the number of jobs that the view would show with only that one chosen.
 */
export const propertiesOf = (
  view: View,
  jobs: readonly JobSummary[],
  known: Known,
): readonly Property[] =>
  (Object.keys(PROPERTIES) as PropertyId[]).flatMap((id) => {
    const { name, of, isQuickOnly = false } = PROPERTIES[id];
    const chosen = view.filters[id] ?? [];
    const values = named(id, [...jobs.flatMap((job) => of(job, known)), ...chosen], known);
    const countOf = (value: string) => jobsOf(withFilter(view, id, [value]), jobs, known).length;
    const choices = values.map((value) => ({ ...value, count: countOf(value.id) }));
    return choices.length === 0 ? [] : { id, name, choices, chosen, isQuickOnly };
  });
