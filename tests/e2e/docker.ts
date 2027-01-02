import { execFileSync } from 'node:child_process';

/** What the tests ask of Docker. */

export const docker = (...args: readonly string[]): string =>
  execFileSync('docker', args, { encoding: 'utf8' }).trim();

/** Only what the Leo on this data folder made. */
const of = (home: string) => ['--quiet', '--filter', `label=leo.home=${home}`];

/** Its containers, running or not. */
export const containersOf = (home: string): readonly string[] =>
  docker('ps', '--all', ...of(home))
    .split('\n')
    .filter(Boolean);

export const volumesOf = (home: string): readonly string[] =>
  docker('volume', 'ls', ...of(home))
    .split('\n')
    .filter(Boolean);

/** Removes what a Leo on a test's own data folder made. */
export const removeAll = (home: string): void => {
  const [containers, volumes] = [containersOf(home), volumesOf(home)];
  if (containers.length > 0) docker('rm', '--force', ...containers);
  if (volumes.length > 0) docker('volume', 'rm', '--force', ...volumes);
};
