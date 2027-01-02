import { type ChildProcess, spawn } from 'node:child_process';
import { constants } from 'node:os';
import type { Readable } from 'node:stream';
import { stripVTControlCharacters } from 'node:util';

import type { CheckResult } from '@leo/core/executor';
import type { ScriptCommand } from '@leo/core/step';

import type { Container } from './docker/container';
import { startContainer } from './docker/startContainer';

const MAX_LINES = 200;
/** A line can be a whole bundle. */
const MAX_CHARACTERS = 30_000;
/** How long after the command its output may still be held open, by a process that got away. */
const GRACE_MS = 1000;

type Child = ChildProcess & { readonly stdout: Readable; readonly stderr: Readable };

/** A command, and how to end it with everything it started. */
type Running = { readonly child: Child; readonly kill: () => void };

export type CommandOptions = {
  readonly cwd: string;
  readonly env: Readonly<Record<string, string>>;
  readonly signal: AbortSignal;
  /** Without one the command runs on this computer. */
  readonly container?: Container | undefined;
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
const exitCodeOf = ({ child, kill }: Running): Promise<number> =>
  new Promise((resolve, reject) => {
    let grace: NodeJS.Timeout | undefined;
    child.on('error', reject);
    child.on('exit', () => {
      kill();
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

const start = (run: string, { cwd, env, container }: CommandOptions): Running => {
  if (container !== undefined) {
    const child = startContainer(container, { command: 'sh', args: ['-c', run], cwd, env });
    child.stdin.end();
    return { child, kill: () => child.kill() };
  }
  // Detached, the command leads a process group, which can be killed as one.
  const child = spawn(run, {
    cwd,
    env,
    shell: true,
    detached: true,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  return {
    child,
    kill: () => {
      killGroup(child);
    },
  };
};

/** Runs one command through a shell, to its end. Throws if it is aborted. */
export const runCommand = async (
  { name, run }: ScriptCommand,
  options: CommandOptions,
): Promise<CheckResult> => {
  const { signal } = options;
  signal.throwIfAborted();
  const startedAt = performance.now();
  const running = start(run, options);
  const output = tailOf(running.child);
  signal.addEventListener('abort', running.kill);
  try {
    const exitCode = await exitCodeOf(running);
    signal.throwIfAborted();
    const durationMs = Math.round(performance.now() - startedAt);
    return { name, exitCode, durationMs, output: output() };
  } finally {
    signal.removeEventListener('abort', running.kill);
  }
};
