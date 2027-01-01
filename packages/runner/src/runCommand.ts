import { type ChildProcessByStdio, spawn } from 'node:child_process';
import { constants } from 'node:os';
import type { Readable } from 'node:stream';
import { stripVTControlCharacters } from 'node:util';

import type { CheckResult } from '@leo/core/executor';
import type { ScriptCommand } from '@leo/core/step';

const MAX_LINES = 200;
/** A line can be a whole bundle. */
const MAX_CHARACTERS = 30_000;
/** How long after the command its output may still be held open, by a process that got away. */
const GRACE_MS = 1000;

type Child = ChildProcessByStdio<null, Readable, Readable>;

export type CommandOptions = {
  readonly cwd: string;
  readonly env: Readonly<Record<string, string>>;
  readonly signal: AbortSignal;
};

/** Collects the end of what the command prints. */
const tailOf = ({ stdout, stderr }: Child): (() => string) => {
  let text = '';
  for (const stream of [stdout, stderr]) {
    stream.setEncoding('utf8').on('data', (chunk: string) => {
      text = (text + chunk).slice(-MAX_CHARACTERS);
    });
  }
  return () => stripVTControlCharacters(text).trimEnd().split('\n').slice(-MAX_LINES).join('\n');
};

/** Kills the command and everything it started. */
const killGroup = ({ pid }: Child): void => {
  if (pid === undefined) return;
  try {
    process.kill(-pid, 'SIGKILL');
  } catch (error) {
    // Nothing is left of it.
    if ((error as NodeJS.ErrnoException).code !== 'ESRCH') throw error;
  }
};

/** Resolves to the exit code once nothing of the command is left. */
const exitCodeOf = (child: Child): Promise<number> =>
  new Promise((resolve, reject) => {
    let grace: NodeJS.Timeout | undefined;
    child.on('error', reject);
    child.on('exit', () => {
      killGroup(child);
      grace = setTimeout(() => {
        child.stdout.destroy();
        child.stderr.destroy();
      }, GRACE_MS);
    });
    child.on('close', (code, signal) => {
      clearTimeout(grace);
      // A shell gives a killed command the same number.
      resolve(code ?? 128 + constants.signals[signal ?? 'SIGKILL']);
    });
  });

/** Runs one command through a shell, to its end. Throws if it is aborted. */
export const runCommand = async (
  { name, run }: ScriptCommand,
  { cwd, env, signal }: CommandOptions,
): Promise<CheckResult> => {
  signal.throwIfAborted();
  const startedAt = performance.now();
  // Detached, the command leads a process group, which can be killed as one.
  const child = spawn(run, {
    cwd,
    env,
    shell: true,
    detached: true,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  const output = tailOf(child);
  const abort = () => {
    killGroup(child);
  };
  signal.addEventListener('abort', abort);
  try {
    const exitCode = await exitCodeOf(child);
    signal.throwIfAborted();
    const durationMs = Math.round(performance.now() - startedAt);
    return { name, exitCode, durationMs, output: output() };
  } finally {
    signal.removeEventListener('abort', abort);
  }
};
