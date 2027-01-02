import type { JobSummary, TemplateSummary } from '@leo/core/api';

import { markOf } from '@/ui/integrationMarks';
import type { Option } from '@/ui/options';

import { isIn } from './periods';

/** What a view's rules need to know besides the jobs. */
export type Known = { readonly templates: readonly TemplateSummary[]; readonly now: number };

export type PropertyId =
  | 'needs'
  | 'status'
  | 'template'
  | 'step'
  | 'source'
  | 'repository'
  | 'rounds'
  | 'started'
  | 'changed'
  | 'usage';

/** Something about a job that a view can filter by, and for some also group by. */
type JobProperty = {
  readonly name: string;
  /** The values that a job has. More than one where they overlap, such as today and this week. */
  readonly of: (job: JobSummary, known: Known) => readonly string[];
  /** All the values there are, in order. Without these, any text can be one. */
  readonly values?: readonly Option[];
  /** The names and the order of values that Leo's templates know. */
  readonly listed?: (templates: readonly TemplateSummary[]) => readonly Option[];
  /** The name of any other value. It is the value itself by default. */
  readonly nameOf?: (value: string) => string;
  /** Left out of the Filter menu's properties: a quick filter has it. */
  readonly isQuickOnly?: true;
};

const PERIODS = [
  { id: 'today', label: 'Today' },
  { id: '7d', label: 'Last 7 days' },
  { id: '30d', label: 'Last 30 days' },
] as const;

/** `linear.ticket` is Linear's. */
const integrationOf = (type: string): string => type.split('.')[0] ?? type;

const periodsOf = (at: string, now: number): readonly string[] =>
  PERIODS.filter(({ id }) => isIn(id, at, now)).map(({ id }) => id);

/** By label, as the owner reads it. */
const byLabel = (a: Option, b: Option): number => a.label.localeCompare(b.label);

const templatesIn = (templates: readonly TemplateSummary[]): readonly Option[] =>
  templates.map(({ name, title }) => ({ id: name, label: title })).toSorted(byLabel);

/** A step that two templates share has the name and the place it has in the first. */
const stepsIn = (templates: readonly TemplateSummary[]): readonly Option[] =>
  templates.flatMap(({ steps }) => steps.map(({ key, name }) => ({ id: key, label: name })));

/** In the order that the Filter menu and the chips have them. */
export const PROPERTIES: Readonly<Record<PropertyId, JobProperty>> = {
  needs: {
    name: 'Needs you',
    of: ({ waitingOn }) => (waitingOn === null ? [] : ['you']),
    values: [{ id: 'you', label: 'Yes' }],
    isQuickOnly: true,
  },
  status: {
    name: 'Status',
    of: ({ status }) => [status],
    values: [
      { id: 'waiting', label: 'Waiting for you' },
      { id: 'running', label: 'Working' },
      { id: 'paused', label: 'Paused' },
      { id: 'failed', label: 'Failed' },
      { id: 'stopped', label: 'Stopped' },
      { id: 'done', label: 'Done' },
    ],
  },
  template: { name: 'Template', of: ({ template }) => [template.name], listed: templatesIn },
  step: {
    name: 'Step',
    of: ({ currentStep }) => (currentStep === null ? [] : [currentStep]),
    listed: stepsIn,
  },
  source: {
    name: 'Source',
    // A source without a page is a task that the owner wrote, whatever the template's input is called.
    of: ({ source }) => (source === null ? [] : [source.url ? integrationOf(source.type) : 'task']),
    nameOf: (id) => markOf(id).name,
  },
  repository: {
    name: 'Repository',
    of: ({ repository }) => (repository === null ? [] : [repository]),
  },
  rounds: {
    name: 'Rounds',
    of: ({ round, maxRounds }) => [
      ...(round >= 2 ? ['2'] : []),
      ...(round >= maxRounds ? ['limit'] : []),
    ],
    values: [
      { id: '2', label: '2 or more' },
      { id: 'limit', label: 'At the limit' },
    ],
  },
  started: {
    name: 'Started',
    of: ({ startedAt }, { now }) => periodsOf(startedAt, now),
    values: PERIODS,
  },
  changed: {
    name: 'Changed',
    of: ({ updatedAt }, { now }) => periodsOf(updatedAt, now),
    values: PERIODS,
    isQuickOnly: true,
  },
  usage: {
    name: 'Usage',
    of: ({ tokens }) => [
      ...(tokens > 100_000 ? ['100k'] : []),
      ...(tokens > 1_000_000 ? ['1m'] : []),
    ],
    values: [
      { id: '100k', label: 'Over 100k tokens' },
      { id: '1m', label: 'Over 1M tokens' },
    ],
  },
};

/** The values with their names, in order and each once. */
export const named = (
  id: PropertyId,
  values: readonly string[],
  { templates }: Pick<Known, 'templates'>,
): readonly Option[] => {
  const { values: fixed, listed, nameOf = String } = PROPERTIES[id];
  const wanted = new Set(values);
  const known = (fixed ?? listed?.(templates) ?? []).filter((each) => wanted.delete(each.id));
  return [
    ...known,
    ...[...wanted].map((each) => ({ id: each, label: nameOf(each) })).sort(byLabel),
  ];
};
