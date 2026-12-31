import { DatabaseSync } from 'node:sqlite';

import { describe, expect, it } from 'vitest';

import { migrate } from './database';

const FIRST = 'create table a (id integer) strict';
const SECOND = 'alter table a add column name text';

const setup = () => {
  const db = new DatabaseSync(':memory:');
  return {
    db,
    version: () => db.prepare('pragma user_version').get()?.['user_version'],
    columns: () =>
      db
        .prepare("select name from pragma_table_info('a')")
        .all()
        .map((row) => row['name']),
  };
};

describe('migrate', () => {
  it('applies migrations in order', () => {
    const { db, version, columns } = setup();
    migrate(db, [FIRST, SECOND]);
    expect(columns()).toEqual(['id', 'name']);
    expect(version()).toBe(2);
  });

  it('applies only the ones the database has not had', () => {
    const { db, version, columns } = setup();
    migrate(db, [FIRST]);
    migrate(db, [FIRST, SECOND]);
    migrate(db, [FIRST, SECOND]);
    expect(columns()).toEqual(['id', 'name']);
    expect(version()).toBe(2);
  });

  it('leaves the database as it was when one fails', () => {
    const { db, version, columns } = setup();
    expect(() => {
      migrate(db, [FIRST, 'nonsense']);
    }).toThrow('nonsense');
    expect(columns()).toEqual([]);
    expect(version()).toBe(0);
    migrate(db, [FIRST]);
    expect(version()).toBe(1);
  });

  it('refuses a database from a newer Leo', () => {
    const { db, version } = setup();
    migrate(db, [FIRST, SECOND]);
    expect(() => {
      migrate(db, [FIRST]);
    }).toThrow('The database is at version 2, and this Leo knows only 1');
    expect(version()).toBe(2);
  });
});
