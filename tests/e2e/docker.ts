import { execFileSync } from 'node:child_process';

/** What the tests ask of Docker. */

export const docker = (...args: readonly string[]): string =>
  execFileSync('docker', args, { encoding: 'utf8' }).trim();

/** What the Leo on this data folder made, and no other. */
const list = (home: string, ...kind: readonly string[]): readonly string[] => {
  const ids = docker(...kind, '--quiet', '--filter', `label=leo.home=${home}`);
  return ids.split('\n').filter(Boolean);
};

/** The containers of its jobs, running or not. */
export const containersOf = (home: string) =>
  list(home, 'ps', '--all', '--filter', 'label=leo.job');

/** The network of its jobs, which is there for as long as it runs. */
export const networksOf = (home: string) => list(home, 'network', 'ls');

export const volumesOf = (home: string) => list(home, 'volume', 'ls');

/** Removes what a Leo on a test's own data folder left. */
export const removeAll = (home: string): void => {
  const remove = (ids: readonly string[], ...command: readonly string[]) => {
    if (ids.length > 0) docker(...command, ...ids);
  };
  // In this order: a container holds on to the other two.
  remove(list(home, 'ps', '--all'), 'rm', '--force');
  remove(networksOf(home), 'network', 'rm');
  remove(volumesOf(home), 'volume', 'rm');
};
