import { describe, expect, it } from 'vitest';

import { checkBranch, checkHeader, fillScope, headerOf, ticketOf } from './rules.ts';

const BRANCH = 'feat/leo-14-event-log';
const DEPENDABOT = 'dependabot/npm_and_yarn/minor-and-patch-1a2b';

describe('checkBranch', () => {
  it.each([BRANCH, 'fix/leo-22-round-limit', 'build/leo-5-scaffold', DEPENDABOT])(
    'accepts %s',
    (branch) => {
      expect(checkBranch(branch)).toEqual([]);
    },
  );

  it.each([
    'main',
    '',
    'someone/leo-14-event-log',
    'feat/leo-14',
    'feat/leo-0-event-log',
    'feat/leo-014-event-log',
    'feat/LEO-14-event-log',
    'feat/leo-14-Event-log',
    'feat/leo-14-event-log-',
    'feat/leo-14--event-log',
    'feat/xyz-14-event-log',
    'feature/leo-14-event-log',
    'release/0.2.0',
  ])('refuses "%s"', (branch) => {
    expect(checkBranch(branch)).toHaveLength(1);
  });
});

describe('ticketOf', () => {
  it('reads the ticket from the branch', () => {
    expect(ticketOf(BRANCH)).toBe('LEO-14');
  });

  it('finds none on main', () => {
    expect(ticketOf('main')).toBeUndefined();
  });
});

describe('checkHeader', () => {
  it.each([
    'feat(LEO-14): append every transition as one event',
    'feat(LEO-14)!: rename the waiting status',
  ])('accepts "%s"', (header) => {
    expect(checkHeader(header, BRANCH)).toEqual([]);
  });

  it.each([
    'feat: append',
    'feat(LEO-14) append',
    'feat(LEO-14): Append',
    'feat(leo-14): append',
    'feat(LEO-0): append',
    'feature(LEO-14): append',
    'Merge branch main',
    'fixup! feat(LEO-14): append',
    'chore(deps): bump vite',
    '',
  ])('refuses "%s"', (header) => {
    expect(checkHeader(header, BRANCH)).toHaveLength(1);
  });

  it('refuses a scope that names another ticket', () => {
    expect(checkHeader('feat(LEO-15): append', BRANCH)).toEqual([
      'The header names LEO-15, but the branch belongs to LEO-14.',
    ]);
  });

  it('allows 72 characters and refuses 73', () => {
    const header = 'feat(LEO-14): '.padEnd(72, 'a');
    expect(checkHeader(header, BRANCH)).toEqual([]);
    expect(checkHeader(`${header}a`, BRANCH)).toHaveLength(1);
  });

  it("exempts only Dependabot's own chore(deps) titles", () => {
    expect(checkHeader('chore(deps): bump the minor-and-patch group', DEPENDABOT)).toEqual([]);
    expect(checkHeader('chore(deps-dev): bump vite from 8.3.8 to 8.3.9', DEPENDABOT)).toEqual([]);
    expect(checkHeader('feat: add a thing', DEPENDABOT)).toHaveLength(1);
  });
});

describe('headerOf', () => {
  it('skips blank lines and comments', () => {
    expect(headerOf('\n# Please enter the message\nfeat: add\n\nbody')).toBe('feat: add');
  });
});

describe('fillScope', () => {
  it('adds the ticket to a header without a scope', () => {
    expect(fillScope('feat: add queueing\n\nbody', BRANCH)).toBe(
      'feat(LEO-14): add queueing\n\nbody',
    );
  });

  it('keeps the breaking-change mark', () => {
    expect(fillScope('feat!: add queueing', BRANCH)).toBe('feat(LEO-14)!: add queueing');
  });

  it('copies the summary exactly, dollar signs included', () => {
    expect(fillScope("feat: add $& and $' to x", BRANCH)).toBe("feat(LEO-14): add $& and $' to x");
  });

  it.each([
    ['another scope', 'feat(LEO-15): add', BRANCH],
    ['an unknown type', 'feature: add', BRANCH],
    ['a branch without a ticket', 'feat: add', 'main'],
  ])('leaves %s alone', (_name, message, branch) => {
    expect(fillScope(message, branch)).toBe(message);
  });
});
