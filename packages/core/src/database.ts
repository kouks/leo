import { DatabaseSync } from 'node:sqlite';

import { invariant } from './assert';

/** Applied in order, once each. Only add to the end: databases remember how many they have had. */
const MIGRATIONS: readonly string[] = [
  `create table events (
    seq integer primary key,
    job_id text not null,
    type text not null,
    payload text not null,
    at text not null
  ) strict;
  create index events_by_job on events (job_id);`,
];

/** Applies the migrations the database has not had yet: all of them, or none if one fails. */
export const migrate = (db: DatabaseSync, migrations: readonly string[]): void => {
  db.exec('begin');
  try {
    const version = Number(db.prepare('pragma user_version').get()?.['user_version']);
    invariant(
      version <= migrations.length,
      `The database is at version ${version}, and this Leo knows only ${migrations.length}`,
    );
    for (const sql of migrations.slice(version)) db.exec(sql);
    db.exec(`pragma user_version = ${migrations.length}`);
    db.exec('commit');
  } catch (error) {
    if (db.isTransaction) db.exec('rollback');
    throw error;
  }
};

/** Opens the database at a file path, or in memory for `:memory:`, and brings it up to date. */
export const openDatabase = (file: string): DatabaseSync => {
  const db = new DatabaseSync(file);
  migrate(db, MIGRATIONS);
  return db;
};
