import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import type { IntegrationContext } from '@leo/integrations-sdk/defineIntegration';
import { onTestFinished, vi } from 'vitest';

/** What the stand-in does for the calls that start with these words. */
type Answer = { readonly out?: unknown; readonly err?: string; readonly code?: number };

type Call = {
  readonly args: readonly string[];
  readonly input: string;
  readonly token?: string;
};

const SCRIPT = `#!${process.execPath}
const { appendFileSync, readFileSync } = require('node:fs');
const args = process.argv.slice(2);
const input = readFileSync(0, 'utf8');
const call = { args, input, token: process.env.GH_TOKEN };
appendFileSync(__dirname + '/calls', JSON.stringify(call) + '\\n');
const answers = JSON.parse(readFileSync(__dirname + '/answers', 'utf8'));
const [, answer] = answers.find(([start]) => args.join(' ').startsWith(start)) ?? [];
const { out = '', err = '', code = 0 } = answer ?? { err: 'not expected', code: 1 };
process.stderr.write(err);
process.stdout.write(typeof out === 'string' ? out : JSON.stringify(out));
process.exitCode = code;
`;

/** Puts a stand-in for `gh` where programs are looked up. Returns what it was asked. */
export const standInGh = (answers: Readonly<Record<string, Answer>>) => {
  const folder = mkdtempSync(path.join(tmpdir(), 'leo-gh-'));
  onTestFinished(() => {
    vi.unstubAllEnvs();
    rmSync(folder, { recursive: true });
  });
  writeFileSync(path.join(folder, 'answers'), JSON.stringify(Object.entries(answers)));
  writeFileSync(path.join(folder, 'gh'), SCRIPT, { mode: 0o755 });
  vi.stubEnv('PATH', folder);
  vi.stubEnv('GH_TOKEN', undefined);
  const calls = path.join(folder, 'calls');
  return (): readonly Call[] =>
    existsSync(calls)
      ? readFileSync(calls, 'utf8')
          .trim()
          .split('\n')
          .map((line) => JSON.parse(line) as Call)
      : [];
};

export const CONTEXT: IntegrationContext = { config: {}, signal: new AbortController().signal };
