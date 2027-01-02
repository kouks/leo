import type { Job } from '@leo/core/job';

import type { Container } from './docker/container';

/** Only an agent's has the sessions of the job. */
export type Containers = { readonly agent: Container; readonly script: Container };

/** Where a job's steps work. */
export type Workspace = {
  /** The job's clone of the repository. */
  readonly dir: string;
  /** The home folder of what runs in it. Claude keeps its sessions there. */
  readonly home: string;
  /** The folder with what the job was given, and the files its steps leave for each other. */
  readonly inputs: string;
  /** The names of the files in it. */
  readonly files: readonly string[];
  /** The commit the job started from. */
  readonly base: string;
  /** What its steps run in. Without them they run on this computer, with the rights of its owner. */
  readonly containers?: Containers;
};

/** Makes the workspace if there is none yet. */
export type WorkspaceOf = (job: Job) => Promise<Workspace>;
