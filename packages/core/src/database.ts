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

  `create table step_revisions (
    id text not null,
    revision integer not null,
    definition text not null,
    primary key (id, revision)
  ) strict;
  create table step_tags (
    id text not null,
    tag text not null,
    revision integer not null,
    primary key (id, tag),
    foreign key (id, revision) references step_revisions (id, revision)
  ) strict;`,

  // The ids are in addresses, so a deleted view's is not given to another one.
  `create table saved_views (
    id integer primary key autoincrement,
    name text not null,
    query text not null,
    position integer not null
  ) strict;`,

  // The config has tokens in it: the file is for its owner only.
  `create table integrations (
    id text primary key,
    enabled integer not null,
    config text not null
  ) strict;`,
];

/** Runs all of the writes or, if one throws, none of them. */
export const inTransaction = (db: DatabaseSync, write: () => void): void => {
  db.exec('begin');
  try {
    write();
    db.exec('commit');
  } catch (error) {
    if (db.isTransaction) db.exec('rollback');
    throw error;
  }
};

/** Applies the migrations the database has not had yet: all of them, or none if one fails. */
export const migrate = (db: DatabaseSync, migrations: readonly string[]): void => {
  inTransaction(db, () => {
    const version = Number(db.prepare('pragma user_version').get()?.['user_version']);
    invariant(
      version <= migrations.length,
      `The database is at version ${version}, and this Leo knows only ${migrations.length}`,
    );
    for (const sql of migrations.slice(version)) db.exec(sql);
    db.exec(`pragma user_version = ${migrations.length}`);
  });
};

/** Opens the database at a file path, or in memory for `:memory:`, and brings it up to date. */
export const openDatabase = (file: string): DatabaseSync => {
  const db = new DatabaseSync(file);
  // As safe as the default, and each event is written in a third of the time.
  db.exec('pragma journal_mode = wal');
  migrate(db, MIGRATIONS);
  return db;
};
