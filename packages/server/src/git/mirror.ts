import { execFile, execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { promisify } from 'node:util';

const run = promisify(execFile);

/** None of the owner's git settings, and only repositories on this machine. */
const SETTINGS = {
  GIT_ALLOW_PROTOCOL: 'file',
  GIT_CONFIG_GLOBAL: '/dev/null',
  GIT_CONFIG_NOSYSTEM: '1',
  // A repository could name a server, and how to reach it, for objects it says it lacks.
  GIT_NO_LAZY_FETCH: '1',
  LC_ALL: 'C',
};

/** Who an agent's commits are by. */
const AUTHOR = ['-c', 'user.name=Leo', '-c', 'user.email=leo@localhost'];

/**
 * Leo's own copy of a repository. An agent can change anything in a job's clone, such as its hooks
 * and its git config, so Leo takes the clone's commits from outside and reads them here.
 */
export type Mirror = {
  /** Copies commits from another repository. `refs` has what to name them here, and their name there. */
  readonly fetch: (repository: string, refs: Readonly<Record<string, string>>) => Promise<void>;
  /** Makes a clone with this one branch, checked out. */
  readonly clone: (branch: string, dir: string) => Promise<void>;
  /** The commit that a ref names. */
  readonly commitOf: (ref: string) => Promise<string>;
};

/**
 * Opens the mirror in `dir`, and makes it if there is none. Lint lets only this file start
 * processes in the server, and every git command below runs on the mirror: a clone is only ever
 * the repository that `fetch` reads.
 */
export const openMirror = (dir: string): Mirror => {
  const env = { PATH: process.env['PATH'], ...SETTINGS };
  const git = async (...args: readonly string[]): Promise<string> => {
    try {
      const options = { cwd: dir, env };
      return (await run('git', ['--git-dir', dir, ...args], options)).stdout.trim();
    } catch (error) {
      const { stderr = '', message } = error as Error & { readonly stderr?: string };
      const reason = stderr.trim() === '' ? message : stderr.trim();
      throw new Error(`git ${args[0] ?? ''}: ${reason}`, { cause: error });
    }
  };
  // In one go, so that two jobs cannot both be making it.
  if (!existsSync(dir)) execFileSync('git', ['init', '--quiet', '--bare', dir], { env });

  return {
    fetch: async (repository, refs) => {
      const names = Object.entries(refs).map(([here, there]) => `+${there}:${here}`);
      // shortcut: a job's clone has no tags. Fetch the repository's once a build needs them.
      const only = ['--no-tags', '--no-write-fetch-head'];
      await git('fetch', '--quiet', ...only, '--', repository, ...names);
    },
    clone: async (branch, target) => {
      // As from a server. A local clone links the mirror's files, those of other jobs included.
      const own = ['--no-local', '--single-branch', '--branch', branch];
      // The commits stay in the clone until Leo fetches them.
      const noPush = ['-c', 'remote.origin.pushurl=/dev/null'];
      await git('clone', '--quiet', ...own, ...AUTHOR, ...noPush, '--', dir, target);
    },
    commitOf: (ref) => git('rev-parse', '--verify', '--end-of-options', `${ref}^{commit}`),
  };
};
