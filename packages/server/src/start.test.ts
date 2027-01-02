import { mkdirSync, mkdtempSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { cli } from './cli';
import type { HttpServer } from './http/httpServer';
import type { LeoOptions } from './ownLeo';
import { startLeo } from './serve';
import { saveToken } from './work/claudeToken';

let folder = '';
let home = '';
let leo: HttpServer | null = null;

beforeEach(() => {
  folder = mkdtempSync(path.join(tmpdir(), 'leo-'));
  home = path.join(folder, 'home');
  process.env['LEO_HOME'] = home;
  process.env['INIT_CWD'] = folder;
  mkdirSync(path.join(folder, 'acme/.git'), { recursive: true });
  writeFileSync(path.join(folder, 'task.md'), '\n## CSV export\n\nExport it.\n');
});
afterEach(async () => {
  await leo?.close();
  leo = null;
  delete process.env['LEO_HOME'];
  delete process.env['INIT_CWD'];
  rmSync(folder, { recursive: true });
});

const serve = async (options: Partial<LeoOptions> = {}) => {
  const args = { port: 0, isFake: false, hasDocker: false, keepFailedHours: 24 };
  leo = await startLeo({ ...args, home, complain: () => undefined, ...options });
  return new URL(leo.link).origin;
};

const start = async (...args: readonly string[]) => {
  const lines: string[] = [];
  const say = (line: string) => lines.push(line);
  const code = await cli(['start', ...args], { print: say, complain: say });
  return { code, lines };
};
const JOB = ['implement-feature', '--repo', 'acme', '--task', 'task.md'];

describe('leo start', () => {
  it('starts a job on the running Leo, named after the first line of its task', async () => {
    const origin = await serve();
    saveToken(home, 'sk-ant-oat01-fake');
    expect(await start(...JOB)).toEqual({ code: 0, lines: [`${origin}/jobs/1`] });
    expect(await start(...JOB)).toEqual({ code: 0, lines: [`${origin}/jobs/2`] });
  });

  it('needs a token, which Leo takes while it runs', async () => {
    await serve();
    const { code, lines } = await start(...JOB);
    expect(code).toBe(1);
    expect(lines).toEqual([expect.stringMatching(/^Leo has no Claude token/)]);
  });

  it('starts nothing on a Leo with made-up jobs', async () => {
    await serve();
    await leo?.close();
    await serve({ isFake: true });
    const { code, lines } = await start(...JOB);
    expect({ code, lines }).toEqual({
      code: 1,
      lines: ['Leo is not running. Start it with `pnpm leo serve`.'],
    });
  });

  it('passes on why Leo refused', async () => {
    await serve();
    const { code, lines } = await start('nope', '--repo', '.', '--task', 'task.md');
    expect(code).toBe(1);
    expect(lines[0]).toMatch(/No such template[^]*There is no git repository there/);
  });

  it.each([
    ['no task file', ['implement-feature', '--repo', 'acme', '--task', 'gone.md'], /ENOENT/],
    ['no repository', ['implement-feature', '--task', 'task.md'], /^Usage: leo start/],
    ['no template', ['--repo', 'acme', '--task', 'task.md'], /^Usage: leo start/],
    ['two templates', ['a', ...JOB], /^Usage: leo start/],
  ])('refuses %s', async (_name, args, complaint) => {
    const { code, lines } = await start(...args);
    expect(code).toBe(1);
    expect(lines).toEqual([expect.stringMatching(complaint)]);
  });

  it('leaves the link where only the owner can read it, while Leo runs', async () => {
    await serve();
    const file = path.join(home, 'link');
    expect(statSync(file).mode & 0o777).toBe(0o600);
    await leo?.close();
    leo = null;
    expect(statSync(file, { throwIfNoEntry: false })).toBeUndefined();
  });
});
