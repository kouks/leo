import path from 'node:path';

import { describe, expect, it } from 'vitest';

import { openDatabase } from './database';
import { loadSteps } from './loadSteps';
import { parseStepRef, type Step } from './step';
import { createStepLibrary, seedSteps } from './stepLibrary';

const BUILT_IN = path.join(import.meta.dirname, '../../../steps');

const checks = (command: string): Step => ({
  id: 'checks',
  name: 'Checks',
  type: 'script',
  outcomes: ['pass', 'fail'],
  commands: [{ name: 'Checks', run: command }],
});

const setup = () => {
  const db = openDatabase(':memory:');
  const library = createStepLibrary(db);
  return { db, library, resolve: (ref: string) => library.resolveStep(parseStepRef(ref)) };
};

/** `checks` at revision 2, with revision 1 tagged `stable`. */
const withTwoRevisions = () => {
  const { db, library, resolve } = setup();
  library.saveStep(checks('one'));
  library.saveStep(checks('two'));
  db.exec("insert into step_tags (id, tag, revision) values ('checks', 'stable', 1)");
  return { db, library, resolve };
};

describe('saveStep', () => {
  it('adds a revision each time the step changes, and keeps the earlier ones', () => {
    const { library } = setup();
    expect(library.saveStep(checks('one'))).toEqual({
      id: 'checks',
      revision: 1,
      definition: checks('one'),
    });
    expect(library.saveStep(checks('two')).revision).toBe(2);
    expect(library.saveStep(checks('one')).revision).toBe(3);
    expect(library.revisionsOf('checks')).toEqual([
      { id: 'checks', revision: 1, definition: checks('one') },
      { id: 'checks', revision: 2, definition: checks('two') },
      { id: 'checks', revision: 3, definition: checks('one') },
    ]);
  });

  it('adds nothing when the newest revision is the same, whatever the order of its keys', () => {
    const { library } = setup();
    const first = library.saveStep(checks('one'));
    const reordered = Object.fromEntries(Object.entries(checks('one')).reverse()) as Step;
    expect(library.saveStep(reordered)).toEqual(first);
    expect(library.revisionsOf('checks')).toHaveLength(1);
  });

  it('numbers each step on its own', () => {
    const { library } = withTwoRevisions();
    expect(library.saveStep({ ...checks('one'), id: 'lint' }).revision).toBe(1);
  });

  it('adds no revision when `latest` cannot move', () => {
    const { db, library } = withTwoRevisions();
    db.exec(`create trigger stuck before update on step_tags begin
      select raise(abort, 'stuck');
    end`);
    expect(() => library.saveStep(checks('three'))).toThrow('stuck');
    expect(library.revisionsOf('checks')).toHaveLength(2);
  });
});

describe('resolveStep', () => {
  it.each([
    ['checks', 2],
    ['checks@latest', 2],
    ['checks@r1', 1],
    ['checks@r2', 2],
    ['checks@stable', 1],
  ])('finds %s', (ref, revision) => {
    const { library, resolve } = withTwoRevisions();
    expect(resolve(ref)).toEqual(library.revisionsOf('checks')[revision - 1]);
  });

  it('leaves other tags where they are when `latest` moves', () => {
    const { library, resolve } = withTwoRevisions();
    library.saveStep(checks('three'));
    expect(resolve('checks@latest').revision).toBe(3);
    expect(resolve('checks@stable').revision).toBe(1);
  });

  it.each([
    ['deploy', 'There is no step "deploy"'],
    ['deploy@r1', 'There is no step "deploy"'],
    ['checks@r3', 'Step "checks" has no revision 3'],
    ['checks@beta', 'Step "checks" has no tag "beta"'],
    ['checks@r0', 'Step "checks" has no tag "r0"'],
  ])('says what is missing for %s', (ref, message) => {
    expect(() => withTwoRevisions().resolve(ref)).toThrow(message);
  });
});

describe('listSteps', () => {
  it('has the newest revision of every step, by id', () => {
    const { library } = withTwoRevisions();
    library.saveStep({ ...checks('one'), id: 'build' });
    expect(library.listSteps().map(({ id, revision }) => [id, revision])).toEqual([
      ['build', 1],
      ['checks', 2],
    ]);
  });
});

describe('seedStep', () => {
  it('leaves an edited step alone while the built-in one is as it was', () => {
    const { library, resolve } = setup();
    library.seedStep(checks('built in'));
    library.saveStep(checks('edited'));
    library.seedStep(checks('built in'));
    expect(resolve('checks').definition).toEqual(checks('edited'));
    expect(library.revisionsOf('checks')).toHaveLength(2);
  });

  it('adds a revision when the built-in step changes, and keeps the edit', () => {
    const { library } = setup();
    library.seedStep(checks('built in'));
    library.saveStep(checks('edited'));
    library.seedStep(checks('built in, better'));
    library.seedStep(checks('built in, better'));
    expect(library.revisionsOf('checks').map(({ definition }) => definition)).toEqual([
      checks('built in'),
      checks('edited'),
      checks('built in, better'),
    ]);
    expect(library.listSteps()[0]?.revision).toBe(3);
  });

  it('counts going back to an earlier built-in step as a change', () => {
    const { library, resolve } = setup();
    for (const command of ['one', 'two', 'one']) library.seedStep(checks(command));
    expect(resolve('checks')).toMatchObject({ revision: 3, definition: checks('one') });
  });

  it('adds nothing when the edit already says the same', () => {
    const { library } = setup();
    library.seedStep(checks('one'));
    library.saveStep(checks('two'));
    library.seedStep(checks('two'));
    expect(library.revisionsOf('checks')).toHaveLength(2);
  });
});

describe('seedSteps', () => {
  it('stores the built-in steps once', () => {
    const { library } = setup();
    seedSteps(library, BUILT_IN);
    seedSteps(library, BUILT_IN);
    expect(library.listSteps().map(({ definition }) => definition)).toEqual(loadSteps(BUILT_IN));
    expect(library.listSteps().every(({ revision }) => revision === 1)).toBe(true);
  });

  it('adds a revision for a built-in step that differs, and keeps the one before', () => {
    const { library } = setup();
    library.saveStep(checks('old'));
    seedSteps(library, BUILT_IN);
    expect(library.revisionsOf('checks').map(({ definition }) => definition)).toEqual([
      checks('old'),
      loadSteps(BUILT_IN).find(({ id }) => id === 'checks'),
    ]);
  });
});
