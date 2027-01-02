import { createHash } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import path from 'node:path';

import type { JobDiff } from '@leo/core/api';
import type { ChangeCount } from '@leo/core/executor';
import type { GitSource } from '@leo/core/integration';
import type { Workspace } from '@leo/runner/workspace';

import type { JobFiles } from './jobFiles';
import { type Mirror, openMirror } from './mirror';

export type JobSource = {
  readonly jobId: string;
  /** What the job is called. The branch is named after it. */
  readonly name: string;
  /** The folder of a repository on this machine, or the name of one on a server: `acme/web`. */
  readonly repository: string;
  /** Without it, the branch the repository is on. */
  readonly baseBranch?: string;
  /** What goes in the job's inputs folder, by file name. */
  readonly inputs?: Readonly<Record<string, string>>;
};

/** From one commit of a job to another. Null is the one it started at. */
export type CommitRange = { readonly from: string | null; readonly to: string };

export type JobClones = {
  /** Whether a repository has a branch of this name. */
  readonly hasBranch: (repository: string, branch: string) => Promise<boolean>;
  /** The job's workspace, with a clone on a branch of its own. Makes it if there is none. */
  readonly open: (source: JobSource) => Promise<Workspace>;
  /** Copies the job's commits into Leo's mirror. Returns the last one, and what changed since `from`. */
  readonly collect: (
    source: JobSource,
    from: CommitRange['from'],
  ) => Promise<{ readonly commit: string; readonly changes?: ChangeCount }>;
  /** Reads a file of the inputs folder as the last step left it. Null when there is none. */
  readonly readInput: (source: JobSource, name: string) => Promise<string | null>;
  /** What the job changed between two commits that `collect` returned. */
  readonly diff: (source: JobSource, range: CommitRange) => Promise<JobDiff>;
};

const MAX_SLUG = 40;

/** `leo/14-csv-export` */
export const branchOf = ({ jobId, name }: Pick<JobSource, 'jobId' | 'name'>): string => {
  const words = name.toLowerCase().match(/[a-z0-9]+/g) ?? [];
  const slug = words.join('-').slice(0, MAX_SLUG).replace(/-$/, '');
  return `leo/${[jobId, slug].filter(Boolean).join('-')}`;
};

/** The ref in the mirror for the commit a job started from. */
export const baseRefOf = ({ jobId }: Pick<JobSource, 'jobId'>): string => `refs/leo/base/${jobId}`;

const mirrorOf = (dataDir: string, repository: string): Mirror => {
  const id = createHash('sha256').update(repository).digest('hex').slice(0, 12);
  mkdirSync(path.join(dataDir, 'mirrors'), { recursive: true });
  return openMirror(path.join(dataDir, 'mirrors', `${path.basename(repository)}-${id}.git`));
};

/** Where git finds a repository. */
export type Locate = (repository: string) => Promise<string | GitSource>;

type Places = { readonly files: JobFiles; readonly mirror: Mirror; readonly locate: Locate };

/** Takes the job's branch from its repository, and makes the job's files. */
const make = async (source: JobSource, { files, mirror, locate }: Places): Promise<void> => {
  const { jobId, baseBranch, inputs = {} } = source;
  const repository = await locate(source.repository);
  const base = baseBranch === undefined ? 'HEAD' : `refs/heads/${baseBranch}`;
  const branch = branchOf(source);
  await mirror.fetch(repository, { [baseRefOf(source)]: base, [`refs/heads/${branch}`]: base });
  await files.make(jobId, { inputs, mirror, branch });
};

/** Every job gets its own clone: in a shared repository, one job's hooks would run for another. */
export const createJobClones = (
  dataDir: string,
  files: JobFiles,
  locate: Locate = (folder) => Promise.resolve(folder),
): JobClones => ({
  hasBranch: async (repository, branch) =>
    mirrorOf(dataDir, repository).hasBranch(await locate(repository), branch),
  open: async (source) => {
    const mirror = mirrorOf(dataDir, source.repository);
    if (!files.isMade(source.jobId)) await make(source, { files, mirror, locate });
    return {
      ...(await files.open(source.jobId)),
      base: await mirror.commitOf(baseRefOf(source)),
    };
  },
  collect: async (source, from) => {
    const ref = `refs/heads/${branchOf(source)}`;
    const mirror = mirrorOf(dataDir, source.repository);
    await mirror.fetch(files.clone(source.jobId), { [ref]: ref });
    const commit = await mirror.commitOf(ref);
    // The next agent may rewrite it, and the diff of this run still needs it.
    await mirror.keep(`refs/leo/commits/${source.jobId}/${commit}`, commit);
    const changes = await mirror.count(from ?? baseRefOf(source), commit);
    return { commit, ...(changes.files > 0 && { changes }) };
  },
  readInput: ({ jobId }, name) => files.readInput(jobId, name),
  diff: (source, { from, to }) =>
    mirrorOf(dataDir, source.repository).diff(from ?? baseRefOf(source), to),
});
