import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const LINT = `
import { readFileSync } from 'node:fs';
if (!readFileSync('sum.js', 'utf8').trim().endsWith(';')) {
  console.error('sum.js: no semicolon');
  process.exit(1);
}
`;

const TEST = `
import assert from 'node:assert';
import test from 'node:test';
import { sum } from './sum.js';
test('sum', () => assert.equal(sum(1, 2), 3));
`;

const FILES = {
  'package.json': JSON.stringify({
    name: 'toy',
    type: 'module',
    scripts: { test: 'node --test', lint: 'node lint.js', typecheck: 'node --check sum.js' },
  }),
  'sum.js': 'export const sum = (a, b) => a - b;\n',
  'sum.test.js': TEST,
  'lint.js': LINT,
};

export const git = (folder: string, ...args: readonly string[]): string =>
  execFileSync('git', args, { cwd: folder, encoding: 'utf8' }).trim();

/** A small project with a bug, whose checks are the ones the built-in Checks step runs. */
export const makeToyRepository = (folder: string): void => {
  mkdirSync(folder, { recursive: true });
  for (const [file, content] of Object.entries(FILES)) {
    writeFileSync(path.join(folder, file), content);
  }
  git(folder, 'init', '--quiet', '--initial-branch', 'main');
  git(folder, 'add', '--all');
  const author = ['-c', 'user.name=Owner', '-c', 'user.email=owner@example.com'];
  git(folder, ...author, 'commit', '--quiet', '--message', 'Start');
};
