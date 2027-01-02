import { existsSync, mkdtempSync, readFileSync, realpathSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { invariant } from '@leo/core/assert';
import type { StepContext, StepEvent } from '@leo/core/executor';
import type { ScriptStep } from '@leo/core/step';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { createScriptExecutor } from './scriptExecutor';
import { contextAt, LEO_ENV } from './stepFixture';

let folder = '';
let checks: StepContext;

beforeEach(async () => {
  folder = realpathSync(mkdtempSync(path.join(tmpdir(), 'leo-script-')));
  checks = await contextAt('checks');
});

afterEach(() => {
  rmSync(folder, { recursive: true });
});

type Changes = { readonly dir?: string; readonly signal?: AbortSignal } & Pick<
  Partial<ScriptStep>,
  'exitCodes'
>;

/** Runs the built-in Checks step with these commands, each named after its letter: a, b, c. */
const run = async (commands: readonly string[], changes: Changes = {}) => {
  const { dir = folder, signal = checks.signal, ...rest } = changes;
  const named = commands.map((command, index) => ({ name: 'abc'.charAt(index), run: command }));
  const { definition: builtIn } = checks.step;
  invariant(builtIn.type === 'script', 'Checks is not a script step');
  const definition = { ...builtIn, ...rest, commands: named };
  const executor = createScriptExecutor({
    env: LEO_ENV,
    workspaceOf: () =>
      Promise.resolve({ dir, home: '/jobs/1/home', inputs: '', files: [], base: '' }),
  });
  const events: StepEvent[] = [];
  const context = { ...checks, signal, step: { ...checks.step, definition } };
  for await (const event of executor.run(context)) events.push(event);
  return events;
};

const outputOf = async (command: string): Promise<string | undefined> => {
  const end = (await run([command])).at(-1);
  return end?.type === 'ended' ? end.checks?.[0]?.output : undefined;
};

const isAlive = (pidFile: string): boolean => {
  try {
    return process.kill(Number(readFileSync(path.join(folder, pidFile), 'utf8')), 0);
  } catch {
    return false;
  }
};

const durationMs = expect.any(Number) as number;

describe('a script step', () => {
  it('passes when its commands do', async () => {
    expect(await run(['true', 'echo hi'])).toEqual([
      { type: 'output', text: 'Running', code: 'true' },
      { type: 'output', text: 'Running', code: 'echo hi' },
      {
        type: 'ended',
        outcome: 'pass',
        checks: [
          { name: 'a', exitCode: 0, durationMs, output: '' },
          { name: 'b', exitCode: 0, durationMs, output: 'hi' },
        ],
      },
    ]);
  });

  it('runs every command, and fails when one does', async () => {
    const events = await run(['echo no >&2; exit 3', 'true', 'false']);
    expect(events.at(-1)).toEqual({
      type: 'ended',
      outcome: 'fail',
      note: 'a and c failed',
      checks: [
        { name: 'a', exitCode: 3, durationMs, output: 'no' },
        { name: 'b', exitCode: 0, durationMs, output: '' },
        { name: 'c', exitCode: 1, durationMs, output: '' },
      ],
    });
  });

  it('takes its outcome from the first exit code that is not 0', async () => {
    const exitCodes = { 0: 'pass', 3: 'pass', 4: 'fail' };
    const outcome = async (commands: readonly string[]) =>
      (await run(commands, { exitCodes })).at(-1);
    expect(await outcome(['true'])).toMatchObject({ outcome: 'pass' });
    expect(await outcome(['true', 'exit 3', 'exit 4'])).toMatchObject({ outcome: 'pass' });
    expect(await outcome(['exit 4', 'exit 3'])).toMatchObject({ outcome: 'fail' });
    await expect(outcome(['exit 5'])).rejects.toThrow('"checks" has no outcome for exit code 5');
  });

  it('counts a command that was killed as failed', async () => {
    const end = (await run(['kill -9 $$'])).at(-1);
    expect(end).toMatchObject({ outcome: 'fail', checks: [{ exitCode: 137 }] });
  });

  it('runs in the workspace with nothing of the owner around', async () => {
    expect(await outputOf('pwd')).toBe(folder);
    const env = await outputOf('env');
    expect(env).toContain('HOME=/jobs/1/home');
    expect(env).toContain('CI=1');
    expect(env).not.toContain('secret');
  });

  it('keeps the end of what a command prints, in plain text', async () => {
    const lines = (await outputOf('seq 1 500'))?.split('\n');
    expect(lines).toHaveLength(200);
    expect(lines?.at(-1)).toBe('500');
    expect(await outputOf("head -c 100000 /dev/zero | tr '\\0' x")).toHaveLength(30_000);
    expect(await outputOf(String.raw`printf '\033[31mred\033[0m'`)).toBe('red');
  });

  it('cannot start without its workspace', async () => {
    await expect(run(['true'], { dir: path.join(folder, 'gone') })).rejects.toThrow('ENOENT');
  });
});

describe('a script step leaves nothing running', () => {
  it('when it is aborted', async () => {
    const job = new AbortController();
    const running = run(['sleep 60 & echo $! > pid; sleep 60'], { signal: job.signal });
    await expect.poll(() => isAlive('pid')).toBe(true);
    job.abort();
    await expect(running).rejects.toThrow('aborted');
    await expect.poll(() => isAlive('pid')).toBe(false);
    await expect(run(['touch late'], { signal: job.signal })).rejects.toThrow('aborted');
    expect(existsSync(path.join(folder, 'late'))).toBe(false);
  });

  it('when a command ends before what it started', async () => {
    const end = (await run(['sleep 60 & echo $! > pid; echo up'])).at(-1);
    expect(end).toMatchObject({ outcome: 'pass', checks: [{ output: 'up' }] });
    await expect.poll(() => isAlive('pid')).toBe(false);
  });

  it('and does not wait for a process that got away', async () => {
    const startedAt = performance.now();
    const getAway = "setsid sh -c 'touch away; sleep 4' & until [ -e away ]; do sleep 0.01; done";
    const end = (await run([`${getAway}; echo up`])).at(-1);
    expect(end).toMatchObject({ outcome: 'pass', checks: [{ output: 'up' }] });
    expect(performance.now() - startedAt).toBeLessThan(3000);
  });
});
