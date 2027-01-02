import type { JobOptions } from './job';

/** What `POST /api/jobs` takes. It answers with the `id` of the job it started. */
export type NewJob = Pick<JobOptions, 'baseBranch' | 'notes' | 'draftPr'> & {
  /** The template's slug. */
  readonly template: string;
  /** What to give it, such as `LIN-482`, by the names of the template's inputs. */
  readonly inputs: Readonly<Record<string, readonly string[]>>;
  /** How many times the job may enter the same step, in the place of the template's limit. */
  readonly maxRounds?: number;
  /** Whether the job waits for the owner to approve its spec. */
  readonly approveSpec?: boolean;
};

/** What `POST /api/jobs/local` takes: a job that needs no outside service. */
export type NewLocalJob = Pick<NewJob, 'template'> & {
  /** The folder of a git repository on this machine. */
  readonly repository: string;
  readonly name: string;
  /** What to do, in Markdown. */
  readonly task: string;
};

/** What `/api/queue` tells of a job that would start now. */
export type Queue = {
  /** How many jobs it would wait behind. */
  readonly ahead: number;
};
