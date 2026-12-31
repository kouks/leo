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
  /** Saves a built-in step, unless it is as it was when it was last seeded. */
  readonly seedStep: (definition: Step) => void;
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

const createReader = (db: DatabaseSync) => {
  const revisions = db.prepare('select * from step_revisions where id = ? order by revision');
  const tagged = db.prepare(`${TAGGED} where id = ? and tag = ?`);
  const latest = db.prepare(`${TAGGED} where tag = 'latest' order by id`);
  return {
    revisionsOf: (id: string) => (revisions.all(id) as Row[]).map(revisionOf),
    listSteps: () => (latest.all() as Row[]).map(revisionOf),
    tagged: (id: string, tag: string): StepRevision | undefined => {
      const row = tagged.get(id, tag) as Row | undefined;
      return row && revisionOf(row);
    },
  };
};

const resolve = ({ id, tag }: StepRef, reader: ReturnType<typeof createReader>): StepRevision => {
  const revisions = reader.revisionsOf(id);
  invariant(revisions.length > 0, `There is no step "${id}"`);
  const number = /^r([1-9]\d*)$/.exec(tag)?.[1];
  const found = number === undefined ? reader.tagged(id, tag) : revisions[Number(number) - 1];
  const missing = number === undefined ? `tag "${tag}"` : `revision ${number}`;
  invariant(found, `Step "${id}" has no ${missing}`);
  return found;
};

export const createStepLibrary = (db: DatabaseSync): StepLibrary => {
  const reader = createReader(db);
  const { revisionsOf, listSteps, tagged } = reader;
  const insert = db.prepare(
    'insert into step_revisions (id, revision, definition) values (?, ?, ?)',
  );
  const moveTag = db.prepare(
    `insert into step_tags (id, tag, revision) values (?, ?, ?)
     on conflict (id, tag) do update set revision = excluded.revision`,
  );

  const saveStep = (definition: Step): StepRevision => {
    const { id } = definition;
    const newest = tagged(id, 'latest');
    if (newest && isDeepStrictEqual(newest.definition, definition)) return newest;
    const revision = (newest?.revision ?? 0) + 1;
    inTransaction(db, () => {
      insert.run(id, revision, JSON.stringify(definition));
      moveTag.run(id, 'latest', revision);
    });
    return { id, revision, definition };
  };

  return {
    saveStep,
    seedStep: (definition) => {
      const { id } = definition;
      if (isDeepStrictEqual(tagged(id, 'builtin')?.definition, definition)) return;
      moveTag.run(id, 'builtin', saveStep(definition).revision);
    },
    resolveStep: (ref) => resolve(ref, reader),
    listSteps,
    revisionsOf,
  };
};

/** Seeds the steps in a folder. A step the owner edited stays edited until its file changes. */
export const seedSteps = (library: StepLibrary, dir: string): void => {
  for (const step of loadSteps(dir)) library.seedStep(step);
};
