import type { CheckResult } from '@leo/core/executor';

/** `Tests  1 failed | 211 passed (212)` in Vitest, `Tests: 1 failed, 211 passed, 212 total` in Jest. */
const VITEST_OR_JEST = /^\s*Tests:? +(?<failed>\d+) failed\b.*?(?<all>\d+)(?:\)| total)$/gm;
/** `# tests 212` and, some lines on, `# fail 1`. In a terminal the mark is `ℹ`. */
const NODE = /^[#ℹ] tests (?<all>\d+)$[^]*?^[#ℹ] fail (?<failed>[1-9]\d*)$/gm;
/** The same lines, for how many passed. */
const PASSED = /^(?:\s*Tests:? .*?(?<tests>\d+) passed\b.*|[#ℹ] pass (?<node>\d+))$/gm;

/** What the one match in a check's output has. Several runs, as in a monorepo, have no one number. */
const onlyMatch = (output: string, runners: readonly RegExp[]) => {
  const [match, ...others] = runners.flatMap((runner) => [...output.matchAll(runner)]);
  return others.length > 0 ? undefined : match?.groups;
};

/** "1 of 212" tests, where the output says so. */
const failedOf = ({ output }: CheckResult): string | null => {
  const counts = onlyMatch(output, [VITEST_OR_JEST, NODE]);
  return counts ? `${counts['failed']} of ${counts['all']}` : null;
};

const passedOf = ({ output }: CheckResult): string | null => {
  const counts = onlyMatch(output, [PASSED]);
  return counts?.['tests'] ?? counts?.['node'] ?? null;
};

const isPassed = ({ exitCode }: CheckResult) => exitCode === 0;

/**
 * What a check came to, in a few words: "1 of 212 failed" where its output says so.
 * shortcut: knows Vitest, Jest and node:test, add another runner here when a repository uses it.
 */
export const resultOf = (check: CheckResult): string => {
  const count = isPassed(check) ? passedOf(check) : failedOf(check);
  const word = isPassed(check) ? 'passed' : 'failed';
  return count === null ? capital(word) : `${count} ${word}`;
};

const capital = (text: string) => `${text.charAt(0).toUpperCase()}${text.slice(1)}`;
/** "Lint" becomes "lint" inside a line. "E2E" stays. */
const inLine = (name: string) =>
  /^\p{Lu}\p{Ll}/u.test(name) ? `${name.charAt(0).toLowerCase()}${name.slice(1)}` : name;

const LIST = new Intl.ListFormat('en-GB');

/** "212 tests, lint and types passed". What failed comes first. */
export const checksLine = (checks: readonly CheckResult[]): string => {
  const listOf = (some: readonly CheckResult[], count: typeof passedOf, word: string) => {
    const names = some.map((check) => [count(check) ?? [], inLine(check.name)].flat().join(' '));
    return some.length === 0 ? [] : [`${LIST.format(names)} ${word}`];
  };
  const failed = listOf(
    checks.filter((check) => !isPassed(check)),
    failedOf,
    'failed',
  );
  return capital([...failed, ...listOf(checks.filter(isPassed), passedOf, 'passed')].join(', '));
};
