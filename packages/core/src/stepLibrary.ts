import type { DatabaseSync } from 'node:sqlite';
import { isDeepStrictEqual } from 'node:util';

import { invariant } from './assert';
import { inTransaction } from './database';
import { loadSteps } from './loadSteps';
import type { Step, StepRef, StepRevision } from './step';

/** Every step, with every revision it has had. */
export type StepLibrary = {
  /** Adds a revision and moves `latest` to it, unless the newest one is the same already. */
  readonly saveStep: (definition: Step) => StepRevision;
  readonly resolveStep: (ref: StepRef) => StepRevision;
  /** The newest revision of each step, by id. */
  readonly listSteps: () => readonly StepRevision[];
  /** Oldest first. */
  readonly revisionsOf: (id: string) => readonly StepRevision[];
};

type Row = { readonly id: string; readonly revision: number; readonly definition: string };

const revisionOf = ({ id, revision, definition }: Row): StepRevision => ({
  id,
  revision,
  definition: JSON.parse(definition) as Step,
});

const TAGGED = 'select r.* from step_tags t join step_revisions r using (id, revision)';

const prepare = (db: DatabaseSync) => ({
  revisions: db.prepare('select * from step_revisions where id = ? order by revision'),
  tagged: db.prepare(`${TAGGED} where id = ? and tag = ?`),
  latest: db.prepare(`${TAGGED} where tag = 'latest' order by id`),
  insert: db.prepare('insert into step_revisions (id, revision, definition) values (?, ?, ?)'),
  moveLatest: db.prepare(
    `insert into step_tags (id, tag, revision) values (?, 'latest', ?)
     on conflict (id, tag) do update set revision = excluded.revision`,
  ),
});

export const createStepLibrary = (db: DatabaseSync): StepLibrary => {
  const sql = prepare(db);

  const revisionsOf = (id: string) => (sql.revisions.all(id) as Row[]).map(revisionOf);

  const tagged = (id: string, tag: string): StepRevision | undefined => {
    const row = sql.tagged.get(id, tag) as Row | undefined;
    return row && revisionOf(row);
  };

  return {
    saveStep: (definition) => {
      const { id } = definition;
      const newest = tagged(id, 'latest');
      if (newest && isDeepStrictEqual(newest.definition, definition)) return newest;
      const revision = (newest?.revision ?? 0) + 1;
      inTransaction(db, () => {
        sql.insert.run(id, revision, JSON.stringify(definition));
        sql.moveLatest.run(id, revision);
      });
      return { id, revision, definition };
    },
    resolveStep: ({ id, tag }) => {
      const revisions = revisionsOf(id);
      invariant(revisions.length > 0, `There is no step "${id}"`);
      const number = /^r([1-9]\d*)$/.exec(tag)?.[1];
      const found = number === undefined ? tagged(id, tag) : revisions[Number(number) - 1];
      const missing = number === undefined ? `tag "${tag}"` : `revision ${number}`;
      invariant(found, `Step "${id}" has no ${missing}`);
      return found;
    },
    listSteps: () => (sql.latest.all() as Row[]).map(revisionOf),
    revisionsOf,
  };
};

/** Saves the steps in a folder. One that differs from its newest revision becomes the latest. */
export const seedSteps = (library: StepLibrary, dir: string): void => {
  for (const step of loadSteps(dir)) library.saveStep(step);
};
