import type { ChangedFile, JobDiff } from '@leo/core/api';
import type { ChangeCount, CheckResult } from '@leo/core/executor';

import { readHunk } from '../git/readDiff';
import type { FakeJob } from './cast';

/** What changed in some of the made-up files, as git writes it. */
const PATCHES: Readonly<Record<string, readonly string[]>> = {
  'src/auth/limiter.ts': [
    `-1,4 +1,5 @@
 import { redis } from '../redis';
-import { config } from '../config';
+import { ATTEMPTS, WINDOW_SECONDS } from './limits';
+import { now } from '../clock';
${' '}
 /** Counts the attempts to sign in, for an account and for an address. */`,
    `-12,6 +13,13 @@ export
 export const allow = async (key: string): Promise<boolean> => {
-  return true;
+  const start = now() - WINDOW_SECONDS * 1000;
+  const [, , count] = await redis.multi().zremrangebyscore(key, 0, start).zadd(key, now(), crypto.randomUUID()).zcard(key).exec();
+  await redis.expire(key, WINDOW_SECONDS);
+  return Number(count) <= ATTEMPTS;
 };`,
  ],
  'src/routes/login.ts': [
    `-23,4 +23,7 @@
   const { email, password } = await readBody(request);
+  if (!(await allow(email)) || !(await allow(request.ip))) {
+    return respond(429, { 'Retry-After': String(WINDOW_SECONDS) });
+  }
   const user = await findUser(email);`,
  ],
};

const ANY_PATCH = [
  `-8,5 +8,6 @@
 export const settings = {
-  isReady: false,
+  isReady: true,
+  since: '2026-01-05',
 };`,
];

const fakeFile = (path: string): ChangedFile => {
  const hunks = (PATCHES[path] ?? ANY_PATCH).map(readHunk);
  const count = (wanted: string) => hunks.flat().filter(({ kind }) => kind === wanted).length;
  return { path, status: 'modified', added: count('add'), removed: count('delete'), hunks };
};

/** What a job's first round of work changes, or a later one: that puts one file right. */
export const filesIn = (files: FakeJob['files'], isFirst: boolean): FakeJob['files'] =>
  isFirst ? files : [files[0]];

export const fakeDiff = (files: readonly string[]): JobDiff => ({
  files: files.map(fakeFile),
  isCut: false,
});

export const fakeCount = (files: readonly string[]): ChangeCount => {
  const sum = (key: 'added' | 'removed') =>
    files.reduce((total, path) => total + (fakeFile(path)[key] ?? 0), 0);
  return { files: files.length, added: sum('added'), removed: sum('removed') };
};

const FAILURE = ` FAIL  test/limiter.test.ts > counts the attempts of each address
AssertionError: expected 200 to be 429

 Test Files  1 failed | 24 passed (25)
      Tests  1 failed | 211 passed (212)`;

export const fakeChecks = (outcome: string): { readonly checks: readonly CheckResult[] } => {
  const isFailed = outcome === 'fail';
  const output = isFailed ? FAILURE : '      Tests  212 passed (212)';
  return {
    checks: [
      { name: 'Tests', exitCode: isFailed ? 1 : 0, durationMs: 8400, output },
      { name: 'Lint', exitCode: 0, durationMs: 3100, output: '' },
      { name: 'Types', exitCode: 0, durationMs: 5200, output: '' },
    ],
  };
};
