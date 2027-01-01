import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

/** What the tests with real repositories share. */

/** Runs git in a folder, as its owner or an agent does. */
export const git = (dir: string, ...args: readonly string[]): string => {
  const env = { ...process.env, GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_NOSYSTEM: '1' };
  return execFileSync('git', args, { cwd: dir, env, encoding: 'utf8', stdio: 'pipe' }).trim();
};

/** Writes the files and commits everything. Returns the commit. */
export const commit = (dir: string, files: Readonly<Record<string, string>>): string => {
  for (const [name, content] of Object.entries(files)) {
    mkdirSync(path.dirname(path.join(dir, name)), { recursive: true });
    writeFileSync(path.join(dir, name), content);
  }
  git(dir, 'add', '--all');
  git(dir, 'commit', '--quiet', '--message', `Change ${Object.keys(files).join(', ')}`);
  return git(dir, 'rev-parse', 'HEAD');
};

/** A folder for Leo's data, and a repository on `main` with one commit. */
export const makeRepository = () => {
  const folder = mkdtempSync(path.join(tmpdir(), 'leo-git-'));
  const repository = path.join(folder, 'acme');
  mkdirSync(repository);
  git(repository, 'init', '--quiet', '--initial-branch', 'main');
  git(repository, 'config', 'user.name', 'Owner');
  git(repository, 'config', 'user.email', 'owner@example.com');
  const first = commit(repository, { 'README.md': '# Acme\n' });
  return { folder, dataDir: path.join(folder, 'leo'), repository, first };
};
