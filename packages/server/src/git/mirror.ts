import { execFile, execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { promisify } from 'node:util';

import type { JobDiff } from '@leo/core/api';
import type { ChangeCount } from '@leo/core/executor';
import type { GitSource } from '@leo/core/integration';

import { localEnv, serverEnv } from './gitEnv';
import { type GitOutput, readCount, readDiff } from './readDiff';

const run = promisify(execFile);

/** Who an agent's commits are by. */
export const AUTHOR = ['user.name=Leo', 'user.email=leo@localhost'];

/** A repository that git reaches through other programs, as it would on a server. */
export type Remote = {
  /** Where it is for those programs. */
  readonly dir: string;
  /** The shell commands for git's `upload-pack` and `receive-pack` there. */
  readonly uploadPack: string;
  readonly receivePack: string;
};

type Source = string | Remote | GitSource;

/**
 * Leo's own copy of a repository. An agent can change anything in a job's clone, such as its hooks
 * and its git config, so Leo takes the clone's commits from outside and reads them here.
 */
export type Mirror = {
  /** Whether another repository has a branch of this name. */
  readonly hasBranch: (repository: Source, branch: string) => Promise<boolean>;
  /** Copies commits from another repository. `refs` has what to name them here, and their name there. */
  readonly fetch: (repository: Source, refs: Readonly<Record<string, string>>) => Promise<void>;
  /** Makes a clone with this one branch, checked out. */
  readonly clone: (branch: string, dir: string) => Promise<void>;
  /** Copies this one branch to another repository. */
  readonly send: (branch: string, to: Remote) => Promise<void>;
  /** The commit that a ref names. */
  readonly commitOf: (ref: string) => Promise<string>;
  /** Names a commit, so that git never deletes it. */
  readonly keep: (ref: string, commit: string) => Promise<void>;
  /** How much changed between two commits. */
  readonly count: (before: string, after: string) => Promise<ChangeCount>;
  /** What changed between two commits. */
  readonly diff: (before: string, after: string) => Promise<JobDiff>;
};

const MAX_OUTPUT = 10_000_000;

/** Git's own diff as it is, whatever a repository would have it run or hide. */
const PLAIN_DIFF = ['diff', '--no-color', '--no-ext-diff', '--no-textconv', '-M'];
/** Git treats files beyond this as binary. */
const MAX_FILE = ['-c', 'core.bigFileThreshold=1m'];

type GitError = Error & {
  readonly code?: unknown;
  readonly stdout?: string;
  readonly stderr?: string;
};

/** Runs git on the repository in `dir` and returns what it writes. */
const gitOn =
  (dir: string, env: NodeJS.ProcessEnv = localEnv()) =>
  async (...args: readonly string[]): Promise<GitOutput> => {
    try {
      const options = { cwd: dir, env, maxBuffer: MAX_OUTPUT };
      const { stdout } = await run('git', ['--git-dir', dir, ...args], options);
      return { text: stdout, isWhole: true };
    } catch (error) {
      const { code, stdout = '', stderr = '', message } = error as GitError;
      if (code === 'ERR_CHILD_PROCESS_STDIO_MAXBUFFER') return { text: stdout, isWhole: false };
      const reason = stderr.trim() === '' ? message : stderr.trim();
      throw new Error(`git ${args[0] ?? ''}: ${reason}`, { cause: error });
    }
  };

/** Git as it can reach a repository, and what to tell it for that. */
const wayTo = (mirror: string, repository: Source) => {
  const git = gitOn(mirror);
  if (typeof repository === 'string') return { git, through: [], from: repository };
  if ('url' in repository) {
    return { git: gitOn(mirror, serverEnv(repository)), through: [], from: repository.url };
  }
  return { git, through: [`--upload-pack=${repository.uploadPack}`], from: repository.dir };
};

/** The commands that take commits from one repository to another. */
const copying = (
  mirror: string,
  git: (...args: readonly string[]) => Promise<string>,
): Pick<Mirror, 'hasBranch' | 'fetch' | 'clone' | 'send'> => ({
  hasBranch: async (repository, branch) => {
    const { git, through, from } = wayTo(mirror, repository);
    const { text } = await git('ls-remote', ...through, '--', from, `refs/heads/${branch}`);
    return text !== '';
  },
  fetch: async (repository, refs) => {
    const names = Object.entries(refs).map(([here, there]) => `+${there}:${here}`);
    // shortcut: a job's clone has no tags. Fetch the repository's once a build needs them.
    const only = ['--no-tags', '--no-write-fetch-head'];
    const { git, through, from } = wayTo(mirror, repository);
    await git('fetch', '--quiet', ...only, ...through, '--', from, ...names);
  },
  clone: async (branch, target) => {
    // As from a server. A local clone links the mirror's files, those of other jobs included.
    const own = ['--no-local', '--single-branch', '--branch', branch];
    // The commits stay in the clone until Leo fetches them.
    const settings = [...AUTHOR, 'remote.origin.pushurl=/dev/null'];
    const set = settings.flatMap((setting) => ['-c', setting]);
    await git('clone', '--quiet', ...own, ...set, '--', mirror, target);
  },
  send: async (branch, { dir, receivePack }) => {
    const ref = `refs/heads/${branch}`;
    await git('push', '--quiet', `--receive-pack=${receivePack}`, '--', dir, `${ref}:${ref}`);
  },
});

/**
 * Opens the mirror in `dir`, and makes it if there is none. Lint lets only this file start
 * processes in the server, and every git command below runs on the mirror: a clone is only ever
 * the repository that `fetch` reads.
 */
export const openMirror = (dir: string): Mirror => {
  const read = gitOn(dir);
  const git = async (...args: readonly string[]) => (await read(...args)).text.trim();
  // In one go, so that two jobs cannot both be making it.
  if (!existsSync(dir))
    execFileSync('git', ['init', '--quiet', '--bare', dir], { env: localEnv() });

  return {
    ...copying(dir, git),
    commitOf: (ref) => git('rev-parse', '--verify', '--end-of-options', `${ref}^{commit}`),
    keep: async (ref, commit) => {
      await git('update-ref', ref, commit);
    },
    count: async (before, after) =>
      readCount(await git(...PLAIN_DIFF, '--shortstat', before, after, '--')),
    diff: async (before, after) => {
      const [raw, numstat, patch] = await Promise.all([
        read(...PLAIN_DIFF, '--raw', '--no-abbrev', '-z', before, after, '--'),
        read(...PLAIN_DIFF, '--numstat', '-z', before, after, '--'),
        read(...MAX_FILE, ...PLAIN_DIFF, '--patch', '--full-index', before, after, '--'),
      ]);
      return readDiff({ raw, numstat, patch });
    },
  };
};
