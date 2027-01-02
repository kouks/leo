import { existsSync, mkdirSync, readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';

import type { Workspace } from '@leo/runner/workspace';

import { readAgentFile } from './agentFile';
import type { Mirror, Remote } from './mirror';

export type NewFiles = {
  /** What goes in the inputs folder, by file name. */
  readonly inputs: Readonly<Record<string, string>>;
  readonly mirror: Mirror;
  /** The branch of the mirror that the clone is made of. */
  readonly branch: string;
};

/** Where jobs have their files: a clone, an inputs folder, and the sessions of their agents. */
export type JobFiles = {
  /** Whether the job has all of its files. */
  readonly isMade: (jobId: string) => boolean;
  /** Makes them, over whatever is left of an earlier try. */
  readonly make: (jobId: string, files: NewFiles) => Promise<void>;
  readonly open: (jobId: string) => Promise<Omit<Workspace, 'base'>>;
  /** Where git finds the clone. */
  readonly clone: (jobId: string) => string | Remote;
  /** Reads a file of the inputs folder, up to a size. Null when there is none. */
  readonly readInput: (jobId: string, name: string) => Promise<string | null>;
  /** Whether a job has files of the other kind, and so cannot go on here. */
  readonly isElsewhere: (jobId: string) => boolean;
  /** The jobs with files that Leo removes once it has no use for them. */
  readonly kept: () => Promise<readonly string[]>;
  /** Removes all files of a job, and whatever still works on them. */
  readonly remove: (jobId: string) => Promise<void>;
};

/** The folder of a job on this computer. */
export const folderOf = (dataDir: string, jobId: string): string =>
  path.join(dataDir, 'jobs', jobId);

/** What is there for a job in Docker, once its volumes are whole. */
export const inDocker = (dataDir: string, jobId: string): string =>
  path.join(folderOf(dataDir, jobId), 'in-docker');

const foldersOf = (dataDir: string, jobId: string) => {
  const folder = folderOf(dataDir, jobId);
  return {
    dir: path.join(folder, 'work'),
    home: path.join(folder, 'home'),
    inputs: path.join(folder, 'inputs'),
  };
};

/** Folders of this computer, for a Leo without Docker. */
export const hostFiles = (dataDir: string): JobFiles => ({
  isMade: (jobId) => existsSync(foldersOf(dataDir, jobId).dir),
  make: async (jobId, { inputs: files, mirror, branch }) => {
    const { dir, home, inputs } = foldersOf(dataDir, jobId);
    for (const folder of [home, inputs]) mkdirSync(folder, { recursive: true });
    // Only now: once an agent was here, a file of this name could be a link to anywhere.
    for (const [name, content] of Object.entries(files)) {
      writeFileSync(path.join(inputs, name), content);
    }
    // Under another name until it is whole: Leo may be stopped on the way.
    const unfinished = `${dir}.unfinished`;
    rmSync(unfinished, { recursive: true, force: true });
    await mirror.clone(branch, unfinished);
    renameSync(unfinished, dir);
  },
  open: (jobId) => {
    const folders = foldersOf(dataDir, jobId);
    return Promise.resolve({ ...folders, files: readdirSync(folders.inputs).sort() });
  },
  clone: (jobId) => foldersOf(dataDir, jobId).dir,
  readInput: (jobId, name) =>
    Promise.resolve(readAgentFile(path.join(foldersOf(dataDir, jobId).inputs, name))),
  isElsewhere: (jobId) => existsSync(inDocker(dataDir, jobId)),
  // The owner can open these folders, and removes them by hand.
  kept: () => Promise.resolve([]),
  remove: () => Promise.resolve(),
});
