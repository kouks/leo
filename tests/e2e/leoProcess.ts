import { type ChildProcess, spawn } from 'node:child_process';
import { once } from 'node:events';
import path from 'node:path';
import { createInterface } from 'node:readline';
import { text } from 'node:stream/consumers';

const ROOT = path.resolve(import.meta.dirname, '../..');

/** Starts `leo` as its own process, on a data folder that is not the owner's. */
const spawnLeo = (home: string, args: readonly string[]): ChildProcess => {
  const leo = spawn(process.execPath, ['tools/run.ts', 'packages/server/src/main.ts', ...args], {
    cwd: ROOT,
    env: { ...process.env, LEO_HOME: home },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  // A test that fails halfway leaves no Leo behind.
  process.once('exit', () => leo.kill());
  return leo;
};

const complaintsOf = ({ stderr }: ChildProcess) => (stderr === null ? '' : text(stderr));

/** Runs `leo` to its end. */
export const runLeo = async (home: string, ...args: readonly string[]) => {
  const leo = spawnLeo(home, args);
  const [complaints] = await Promise.all([complaintsOf(leo), once(leo, 'exit')]);
  return { complaints, code: leo.exitCode };
};

const linkOf = async ({ stdout }: ChildProcess): Promise<string | undefined> => {
  if (stdout === null) return undefined;
  for await (const line of createInterface(stdout)) {
    const link = /^Open (\S+)$/.exec(line)?.[1];
    if (link !== undefined) return link;
  }
  return undefined;
};

export type RunningLeo = { readonly link: string; readonly stop: () => Promise<void> };

/** Starts `leo serve` and waits for its link. */
export const serveLeo = async (home: string, ...args: readonly string[]): Promise<RunningLeo> => {
  const leo = spawnLeo(home, ['serve', ...args]);
  const complaints = complaintsOf(leo);
  const link = await linkOf(leo);
  if (link === undefined) throw new Error(`leo serve did not start: ${await complaints}`);
  return {
    link,
    stop: async () => {
      if (leo.exitCode !== null || leo.signalCode !== null) return;
      leo.kill();
      await once(leo, 'exit');
    },
  };
};
