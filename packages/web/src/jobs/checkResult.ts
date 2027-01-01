import type { CheckResult } from '@leo/core/executor';

/** `Tests  1 failed | 211 passed (212)` in Vitest, `Tests: 1 failed, 211 passed, 212 total` in Jest. */
const VITEST_OR_JEST = /^\s*Tests:? +(?<failed>\d+) failed\b.*?(?<all>\d+)(?:\)| total)$/gm;
/** `# tests 212` and, some lines on, `# fail 1`. In a terminal the mark is `ℹ`. */
const NODE = /^[#ℹ] tests (?<all>\d+)$[^]*?^[#ℹ] fail (?<failed>[1-9]\d*)$/gm;

/**
 * What a check came to, in a few words: "1 of 212 failed" where its output says so.
 * shortcut: knows Vitest, Jest and node:test, add another runner here when a repository uses it.
 */
export const resultOf = ({ exitCode, output }: CheckResult): string => {
  if (exitCode === 0) return 'Passed';
  const [counts, ...others] = [VITEST_OR_JEST, NODE].flatMap((runner) => [
    ...output.matchAll(runner),
  ]);
  // Several runs, as in a monorepo, have no one number.
  if (counts?.groups === undefined || others.length > 0) return 'Failed';
  return `${counts.groups['failed']} of ${counts.groups['all']} failed`;
};
