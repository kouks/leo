import type { Answered, Ask } from './ask';
import type { CheckResult } from './executor';
import type { ResolvedInput } from './integration';
import type { StepRevision } from './step';
import type { Template, TemplateStep } from './template';

export type JobStatus = 'running' | 'waiting' | 'paused' | 'done' | 'failed' | 'stopped';

/**
 * `human`: the step needs the owner's answer. `approval`: the owner has to approve what the step
 * made. `round_limit`: the next step has no rounds left.
 */
export type WaitReason = 'human' | 'approval' | 'round_limit';

/** The owner pauses a job, or interrupts its agent, and it stays so until they say. */
export type PauseReason = 'owner' | 'interrupt' | 'usage_limit';

/** A copy of the template with every step tag resolved, so later edits don't reach the job. */
export type JobTemplate = Omit<Template, 'steps'> & {
  readonly steps: Readonly<
    Record<string, Omit<TemplateStep, 'use'> & { readonly use: StepRevision }>
  >;
};

/** Something the owner said to an agent of their own accord. */
export type OwnerMessage = { readonly text: string; readonly isRead: boolean };

export type StepResult = { readonly outcome: string; readonly note: string | null };

/** What the owner chose for this one job. */
export type JobOptions = {
  /** Without it, the branch the repository is on. */
  readonly baseBranch?: string;
  /** What else they have to say to the agents, in Markdown. */
  readonly notes?: string;
  /** The steps whose results they approve before the job goes on, by key. */
  readonly approve?: readonly string[];
  /** Whether the pull request starts as a draft. */
  readonly draftPr?: boolean;
};

/** A template plus inputs, and how far it has come. */
export type Job = {
  readonly id: string;
  readonly template: JobTemplate;
  /** By input name. A list, because an input may take many. */
  readonly inputs: Readonly<Record<string, readonly ResolvedInput[]>>;
  readonly options: JobOptions;
  readonly status: JobStatus;
  /** Why the job is waiting or paused, or why it failed. */
  readonly reason: string | null;
  /** What the job waits for the owner to answer. */
  readonly ask: Ask | null;
  /** What the owner answered that the step has not heard yet. Once its session speaks, it has. */
  readonly answer: Answered | null;
  /** All that the owner has answered. What they allowed is only here until the next step starts. */
  readonly answers: readonly Answered[];
  /** All that the owner said to the job's agents, and whether one has read it. */
  readonly messages: readonly OwnerMessage[];
  /** The commands that the owner allowed a step for good since the job started, by the step's id. */
  readonly allowed: Readonly<Record<string, readonly string[]>>;
  /** The step the job is in, as a key of `template.steps`. Null until the first one starts. */
  readonly currentStep: string | null;
  /** Whether the current step is waiting for a free slot. The job still counts as running. */
  readonly queued: boolean;
  /** The Claude session of the current step, once it has one. */
  readonly session: string | null;
  /** What the current step ended with, or null while it has not ended. */
  readonly outcome: string | null;
  /** What the owner chose about what the current step made. Null until they have. */
  readonly approval: string | null;
  /** What the last step to end had to say to the next one. */
  readonly note: string | null;
  /** What each step ended with the last time, by key. */
  readonly results: Readonly<Record<string, StepResult>>;
  /** What the last step to end found, if it ran commands. */
  readonly checks: readonly CheckResult[];
  /** The last commit on its branch, as the engine fetched it. */
  readonly commit: string | null;
  /** How many times the job has entered each step, by key. */
  readonly rounds: Readonly<Record<string, number>>;
};
