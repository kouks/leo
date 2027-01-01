import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, renameSync, rmSync } from 'node:fs';
import path from 'node:path';

import type { Workspace } from '@leo/runner/workspace';

import { openMirror } from './mirror';

export type JobSource = {
  readonly jobId: string;
  /** What the job is called. The branch is named after it. */
  readonly name: string;
  /** The folder of the repository on this machine. */
  readonly repository: string;
  /** Without it, the branch the repository is on. */
  readonly baseBranch?: string;
};

/** Where a job lives. Its clone is the workspace's `dir`. */
export type JobFolder = Workspace & {
  /** The Markdown files that all of the job's steps read. */
  readonly inputs: string;
};

export type JobClones = {
  /** Where a job is, or will be. */
  readonly folderOf: (jobId: string) => JobFolder;
  /** Makes the job's folder, with a clone on a branch of its own. Does nothing if it is there. */
  readonly open: (source: JobSource) => Promise<void>;
  /** Copies the job's commits into Leo's mirror and returns the last one. */
  readonly collect: (source: JobSource) => Promise<string>;
};

const MAX_SLUG = 40;

/** `leo/14-csv-export` */
export const branchOf = ({ jobId, name }: JobSource): string => {
  const words = name.toLowerCase().match(/[a-z0-9]+/g) ?? [];
  const slug = words.join('-').slice(0, MAX_SLUG).replace(/-$/, '');
  return `leo/${[jobId, slug].filter(Boolean).join('-')}`;
};

/** The ref in the mirror for the commit a job started from. */
export const baseRefOf = ({ jobId }: Pick<JobSource, 'jobId'>): string => `refs/leo/base/${jobId}`;

/** Every job gets its own clone: in a shared repository, one job's hooks would run for another. */
export const createJobClones = (dataDir: string): JobClones => {
  const folderOf = (jobId: string): JobFolder => {
    const folder = path.join(dataDir, 'jobs', jobId);
    return {
      dir: path.join(folder, 'work'),
      home: path.join(folder, 'home'),
      inputs: path.join(folder, 'inputs'),
    };
  };
  const mirrorOf = ({ repository }: JobSource) => {
    const id = createHash('sha256').update(repository).digest('hex').slice(0, 12);
    mkdirSync(path.join(dataDir, 'mirrors'), { recursive: true });
    return openMirror(path.join(dataDir, 'mirrors', `${path.basename(repository)}-${id}.git`));
  };

  return {
    folderOf,
    open: async (source) => {
      const { dir, home, inputs } = folderOf(source.jobId);
      for (const folder of [home, inputs]) mkdirSync(folder, { recursive: true });
      if (existsSync(dir)) return;
      const { repository, baseBranch } = source;
      const base = baseBranch === undefined ? 'HEAD' : `refs/heads/${baseBranch}`;
      const branch = branchOf(source);
      const mirror = mirrorOf(source);
      await mirror.fetch(repository, { [baseRefOf(source)]: base, [`refs/heads/${branch}`]: base });
      // Under another name until it is whole: Leo may be stopped on the way.
      const unfinished = `${dir}.unfinished`;
      rmSync(unfinished, { recursive: true, force: true });
      await mirror.clone(branch, unfinished);
      renameSync(unfinished, dir);
    },
    collect: async (source) => {
      const ref = `refs/heads/${branchOf(source)}`;
      const mirror = mirrorOf(source);
      await mirror.fetch(folderOf(source.jobId).dir, { [ref]: ref });
      return mirror.commitOf(ref);
    },
  };
};
