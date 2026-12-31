import type { StepRef } from './step';

export type TemplateInput = {
  /** An input type's id: `linear.ticket`. */
  readonly type: string;
  readonly required?: boolean;
  readonly many?: boolean;
};

export type TemplateLimits = {
  /** How many times a job may enter the same step. */
  readonly max_rounds: number;
  readonly step_timeout_min: number;
};

export type TemplateStep = {
  readonly use: StepRef;
  /** For each outcome, the key of the next step, or `done`. */
  readonly next: Readonly<Record<string, string>>;
};

/** Arranges steps, wires each outcome to the next step, and sets limits. */
export type Template = {
  /** The slug: `implement-feature`. */
  readonly name: string;
  /** The name the UI shows: "Implement a feature". */
  readonly title: string;
  readonly inputs: Readonly<Record<string, TemplateInput>>;
  readonly limits: TemplateLimits;
  /** In the order the UI shows them. A job starts at the first. */
  readonly steps: Readonly<Record<string, TemplateStep>>;
};
