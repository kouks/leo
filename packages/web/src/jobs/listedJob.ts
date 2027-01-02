import type { JobSummary } from '@leo/core/api';

/** What a list can show of its jobs besides their names, in order. */
export const COLUMNS = {
  source: 'Source',
  template: 'Template',
  step: 'Step',
  rounds: 'Rounds',
  usage: 'Usage',
  started: 'Started',
  changed: 'Changed',
} as const;

export type Column = keyof typeof COLUMNS;

/** A job as a list shows it. */
export type ListedJob = Pick<JobSummary, 'id' | 'name' | 'status' | 'source'> & {
  readonly template: { readonly title: string; readonly href: string };
  /** The step it is in, and its place among the template's. Null before the first. */
  readonly step: { readonly name: string; readonly place: number; readonly of: number } | null;
  /** The status in a word: "Working", "Question". */
  readonly statusLabel: string;
  /** "2 of 3" */
  readonly rounds: string;
  /** "184k tokens", or null before there is anything to tell. */
  readonly usage: string | null;
  /** "12:38" */
  readonly started: string;
  /** How long ago: "2 min". */
  readonly changed: string;
  readonly href: string;
};
