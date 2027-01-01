import { mkdtempSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { afterEach, beforeEach, expect, it } from 'vitest';

import { hasToken, readToken, saveToken } from './claudeToken';

let folder = '';
let home = '';
beforeEach(() => {
  folder = mkdtempSync(path.join(tmpdir(), 'leo-'));
  home = path.join(folder, 'home');
});
afterEach(() => {
  rmSync(folder, { recursive: true });
});

const modeOf = (file: string) => statSync(file).mode & 0o777;

it('keeps the token for its owner alone', () => {
  expect(hasToken(home)).toBe(false);
  expect(() => readToken(home)).toThrow('Leo has no Claude token. Run `claude setup-token`');
  saveToken(home, ' sk-ant-oat01-one_A-1 \n');
  expect(readToken(home)).toBe('sk-ant-oat01-one_A-1');
  expect(modeOf(home)).toBe(0o700);
  expect(modeOf(path.join(home, 'claude-token'))).toBe(0o600);
});

it('closes a file that was open to others', () => {
  saveToken(home, 'sk-ant-oat01-one');
  const file = path.join(home, 'claude-token');
  rmSync(file);
  writeFileSync(file, '', { mode: 0o644 });
  saveToken(home, 'sk-ant-oat01-two');
  expect(modeOf(file)).toBe(0o600);
});

it.each(['', 'sk-ant-api03-key', 'sk-ant-oat01-a b', 'sk-ant-oat01-a\nsk-ant-oat01-b'])(
  'refuses %j',
  (text) => {
    expect(() => {
      saveToken(home, text);
    }).toThrow('not what `claude setup-token` prints');
    expect(hasToken(home)).toBe(false);
  },
);
