import type { ResolvedInput } from './integration';
import type { StepRevision } from './step';
import type { Template, TemplateStep } from './template';

export type JobStatus = 'running' | 'waiting' | 'paused' | 'done' | 'failed' | 'stopped';

/** A copy of the template with every step tag resolved, so later edits don't reach the job. */
export type JobTemplate = Omit<Template, 'steps'> & {
  readonly steps: Readonly<
    Record<string, Omit<TemplateStep, 'use'> & { readonly use: StepRevision }>
  >;
};

/** A template plus inputs, and how far it has come. */
export type Job = {
  readonly id: string;
  readonly template: JobTemplate;
  /** By input name. A list, because an input may take many. */
  readonly inputs: Readonly<Record<string, readonly ResolvedInput[]>>;
  readonly status: JobStatus;
  /** A key of `template.steps`, or null when the job is in none of them. */
  readonly currentStep: string | null;
  /** How many times the job has entered each step, by key. */
  readonly rounds: Readonly<Record<string, number>>;
};
