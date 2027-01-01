import type { Job } from '@leo/core/job';

/** Where a job's steps work. */
export type Workspace = {
  /** The job's copy of the repository. */
  readonly dir: string;
  /** The home folder of what runs in it. Claude keeps its sessions there. */
  readonly home: string;
};

export type WorkspaceOf = (job: Job) => Workspace;
