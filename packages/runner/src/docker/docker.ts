import { execFile } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { promisify } from 'node:util';

import { type Container, runArgs } from './container';

const run = promisify(execFile);

/** Runs a command of the Docker client to its end, and returns what it prints. */
export const docker = async (...args: readonly string[]): Promise<string> =>
  (await run('docker', args)).stdout.trim();

export const containerName = (): string => `leo-${randomUUID()}`;

/** Runs a program in a container of its own, with `input` to read, and returns what it prints. */
export const runInside = async (
  container: Container,
  [command, ...args]: readonly [string, ...string[]],
  input = '',
): Promise<string> => {
  const running = run('docker', runArgs(containerName(), container, { command, args, env: {} }));
  // The program may end without reading all of it.
  running.child.stdin?.on('error', () => undefined).end(input);
  return (await running).stdout;
};

/** What the Docker client needs of Leo's environment to find Docker. */
const CLIENTS = /^(HOME|PATH|XDG_RUNTIME_DIR|DOCKER_\w+)$/;

const quoted = (word: string): string => `'${word.replaceAll("'", String.raw`'\''`)}'`;

/** The same as a line for a shell, for a program that starts others itself, in any environment. */
export const lineInside = (
  container: Container,
  [command, ...args]: readonly [string, ...string[]],
): string => {
  const env = Object.entries(process.env).flatMap(([name, value = '']) =>
    CLIENTS.test(name) ? [`${name}=${quoted(value)}`] : [],
  );
  const words = ['docker', ...runArgs(containerName(), container, { command, args, env: {} })];
  return [...env, ...words.map(quoted)].join(' ');
};
