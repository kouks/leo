import type { Spec } from './api';
import type { CheckResult } from './executor';

/** How much was changed, in files and in lines. */
export type ChangeCount = {
  readonly files: number;
  readonly added: number;
  readonly removed: number;
};

/** How one run of a step ended, and where the job goes from there. */
export type RunEnd = {
  readonly outcome: string;
  /** The key of the step it leads to. Null when it leads to none. */
  readonly to: string | null;
  /** Whether that step is the same one or an earlier one in the template. */
  readonly isBack: boolean;
  /** What the run had to say to the next one. */
  readonly note: string | null;
  /** The spec that the run wrote. */
  readonly spec?: Spec;
  /** How its commands went, in order. */
  readonly checks?: readonly CheckResult[];
  /** What it changed in the repository, if it did. */
  readonly changes?: ChangeCount;
};

/** A line about something the job did. */
export type Activity = {
  /** The event it tells of. */
  readonly seq: number;
  readonly at: string;
  readonly text: string;
  /** A command or a path, to show after the text. */
  readonly code?: string;
  /** Whether it is what the owner said. */
  readonly isFromOwner?: boolean;
  /** The step that was at work, by its key, and for which time. None on a line about the job itself. */
  readonly run?: { readonly step: string; readonly round: number };
  /** On the line that ends a run. Its text is the outcome in words. */
  readonly end?: RunEnd;
};
