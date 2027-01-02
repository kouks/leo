import { type ChildProcessWithoutNullStreams, spawn } from 'node:child_process';
import { once } from 'node:events';
import path from 'node:path';
import { createInterface } from 'node:readline';
import { text } from 'node:stream/consumers';

const ROOT = path.resolve(import.meta.dirname, '../..');

export type Env = Readonly<Record<string, string>>;

/** Starts `leo` as its own process, on a data folder that is not the owner's. */
const spawnLeo = (home: string, args: readonly string[], env: Env = {}) => {
  const leo = spawn(process.execPath, ['tools/run.ts', 'packages/server/src/main.ts', ...args], {
    cwd: ROOT,
    env: { ...process.env, LEO_HOME: home, ...env },
    // A process group of its own, as in a terminal.
    detached: true,
  });
  // A test that fails halfway leaves no Leo behind.
  const kill = () => leo.kill();
  process.once('exit', kill);
  leo.once('exit', () => process.off('exit', kill));
  return leo;
};

/** Runs `leo` to its end, with `typed` for it to read. */
export const runLeo = async (home: string, args: readonly string[], typed = '') => {
  const leo = spawnLeo(home, args);
  leo.stdin.end(typed);
  const [lines, complaints] = await Promise.all([
    text(leo.stdout),
    text(leo.stderr),
    once(leo, 'exit'),
  ]);
  return { lines, complaints, code: leo.exitCode };
};

const linkOf = async ({ stdout }: ChildProcessWithoutNullStreams): Promise<string | undefined> => {
  for await (const line of createInterface(stdout)) {
    const link = /^Open (\S+)$/.exec(line)?.[1];
    if (link !== undefined) return link;
  }
  return undefined;
};

export type RunningLeo = {
  readonly link: string;
  /** Presses Ctrl+C, which reaches Leo and what it runs at the same moment. */
  readonly stop: () => Promise<void>;
  /** Ends it on the spot, as when the computer runs out of memory. */
  readonly kill: () => Promise<void>;
};

/** Starts `leo serve` and waits for its link. */
export const serveLeo = async (
  home: string,
  args: readonly string[],
  env?: Env,
): Promise<RunningLeo> => {
  const leo = spawnLeo(home, ['serve', ...args], env);
  const complaints = text(leo.stderr);
  const link = await linkOf(leo);
  if (link === undefined) throw new Error(`leo serve did not start: ${await complaints}`);
  const end = async (signal: NodeJS.Signals) => {
    if (leo.pid === undefined || leo.exitCode !== null || leo.signalCode !== null) return;
    process.kill(-leo.pid, signal);
    await once(leo, 'exit');
  };
  return { link, stop: () => end('SIGINT'), kill: () => end('SIGKILL') };
};
