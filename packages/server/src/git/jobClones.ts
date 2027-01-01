import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';

import type { JobDiff } from '@leo/core/api';
import type { Workspace } from '@leo/runner/workspace';

import { type Mirror, openMirror } from './mirror';

export type JobSource = {
  readonly jobId: string;
  /** What the job is called. The branch is named after it. */
  readonly name: string;
  /** The folder of the repository on this machine. */
  readonly repository: string;
  /** Without it, the branch the repository is on. */
  readonly baseBranch?: string;
  /** What goes in the job's inputs folder, by file name. */
  readonly inputs?: Readonly<Record<string, string>>;
};

export type JobClones = {
  /** The job's workspace, with a clone on a branch of its own. Makes it if there is none. */
  readonly open: (source: JobSource) => Promise<Workspace>;
  /** Copies the job's commits into Leo's mirror and returns the last one. */
  readonly collect: (source: JobSource) => Promise<string>;
  /** What the job changed up to one of its commits that `collect` returned. */
  readonly diff: (source: JobSource, commit: string) => Promise<JobDiff>;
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

const foldersOf = (dataDir: string, jobId: string): Omit<Workspace, 'base'> => {
  const folder = path.join(dataDir, 'jobs', jobId);
  return {
    dir: path.join(folder, 'work'),
    home: path.join(folder, 'home'),
    inputs: path.join(folder, 'inputs'),
  };
};

const mirrorOf = (dataDir: string, repository: string): Mirror => {
  const id = createHash('sha256').update(repository).digest('hex').slice(0, 12);
  mkdirSync(path.join(dataDir, 'mirrors'), { recursive: true });
  return openMirror(path.join(dataDir, 'mirrors', `${path.basename(repository)}-${id}.git`));
};

const writeInputs = (folder: string, files: NonNullable<JobSource['inputs']>): void => {
  for (const [name, content] of Object.entries(files)) {
    writeFileSync(path.join(folder, name), content);
  }
};

/** Makes a job's folder, with its clone in it. */
const make = async (
  source: JobSource,
  { dir, home, inputs }: Omit<Workspace, 'base'>,
  mirror: Mirror,
): Promise<void> => {
  for (const folder of [home, inputs]) mkdirSync(folder, { recursive: true });
  // Only now: once an agent was here, a file of this name could be a link to anywhere.
  writeInputs(inputs, source.inputs ?? {});
  const { repository, baseBranch } = source;
  const base = baseBranch === undefined ? 'HEAD' : `refs/heads/${baseBranch}`;
  const branch = branchOf(source);
  await mirror.fetch(repository, { [baseRefOf(source)]: base, [`refs/heads/${branch}`]: base });
  // Under another name until it is whole: Leo may be stopped on the way.
  const unfinished = `${dir}.unfinished`;
  rmSync(unfinished, { recursive: true, force: true });
  await mirror.clone(branch, unfinished);
  renameSync(unfinished, dir);
};

/** Every job gets its own clone: in a shared repository, one job's hooks would run for another. */
export const createJobClones = (dataDir: string): JobClones => ({
  open: async (source) => {
    const folders = foldersOf(dataDir, source.jobId);
    const mirror = mirrorOf(dataDir, source.repository);
    if (!existsSync(folders.dir)) await make(source, folders, mirror);
    return { ...folders, base: await mirror.commitOf(baseRefOf(source)) };
  },
  collect: async (source) => {
    const ref = `refs/heads/${branchOf(source)}`;
    const mirror = mirrorOf(dataDir, source.repository);
    await mirror.fetch(foldersOf(dataDir, source.jobId).dir, { [ref]: ref });
    return mirror.commitOf(ref);
  },
  diff: (source, commit) => mirrorOf(dataDir, source.repository).diff(baseRefOf(source), commit),
});
