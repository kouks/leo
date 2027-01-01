import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { afterEach, beforeEach, expect, it } from 'vitest';

import { readAgentFile } from './agentFile';

let folder = '';
const at = (name: string) => path.join(folder, name);
beforeEach(() => {
  folder = mkdtempSync(path.join(tmpdir(), 'leo-file-'));
});
afterEach(() => {
  rmSync(folder, { recursive: true });
});

it('reads a file, up to a size', () => {
  writeFileSync(at('SPEC.md'), 'Žluťoučký');
  expect(readAgentFile(at('SPEC.md'))).toBe('Žluťoučký');
  writeFileSync(at('long.md'), 'x'.repeat(100_001));
  expect(readAgentFile(at('long.md'))).toHaveLength(100_000);
  expect(readAgentFile(at('none.md'))).toBeNull();
});

it('follows no link, and waits for no pipe', () => {
  writeFileSync(at('claude-token'), 'secret');
  symlinkSync(at('claude-token'), at('SPEC.md'));
  expect(readAgentFile(at('SPEC.md'))).toBeNull();
  mkdirSync(at('folder'));
  expect(readAgentFile(at('folder'))).toBeNull();
  execFileSync('mkfifo', [at('pipe')]);
  expect(readAgentFile(at('pipe'))).toBeNull();
});
