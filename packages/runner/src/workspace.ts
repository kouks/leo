import type { Job } from '@leo/core/job';

/** Where a job's steps work. */
export type Workspace = {
  /** The job's clone of the repository. */
  readonly dir: string;
  /** The home folder of what runs in it. Claude keeps its sessions there. */
  readonly home: string;
  /** What the job was given, and the files its steps leave for each other. */
  readonly inputs: string;
  /** The commit the job started from. */
  readonly base: string;
};

/** Makes the workspace if there is none yet. */
export type WorkspaceOf = (job: Job) => Promise<Workspace>;
