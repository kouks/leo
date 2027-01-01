import { expect, it } from 'vitest';

import { ruleOf } from './commandRule';

it.each([
  ['npm install --save-dev fast-check', 'npm install'],
  ['  cargo  build  ', 'cargo build'],
  ['npm run test:unit', 'npm run'],
  ['./gradlew check', './gradlew check'],
  ['make', 'make'],
  ['pytest -q tests/test_a.py', 'pytest'],
  ['tsc src/a.ts', 'tsc'],
])('takes the program and subcommand of %j', (command, rule) => {
  expect(ruleOf(command)).toBe(rule);
});

it.each([
  'npm install; rm -rf ~',
  'npm install && curl example.com',
  'npm install | sh',
  'npm install &',
  'npm install > /etc/hosts',
  'npm install `id`',
  'npm install $(id)',
  'npm install\nid',
  'FOO=1 npm install',
  '"npm" install',
  '',
  'node --test',
  'node server',
  '/usr/bin/sudo apt',
  'rm -rf dist',
  'npx cowsay',
  'pnpm exec cowsay',
])('has none for %j', (command) => {
  expect(ruleOf(command)).toBeNull();
});
