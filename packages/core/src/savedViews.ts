import type { DatabaseSync } from 'node:sqlite';

import type { SavedView } from './api';
import { must } from './assert';

/** The owner's views of their jobs. They are settings, so they are rows and not events. */
export type SavedViews = {
  /** In the owner's order. */
  readonly list: () => readonly SavedView[];
  /** Saves it after the others. */
  readonly add: (view: Omit<SavedView, 'id'>) => SavedView;
  /** Returns the view as it is now, or null if there is none with that id. */
  readonly change: (id: string, changes: Partial<Omit<SavedView, 'id'>>) => SavedView | null;
  /** Returns whether there was one. */
  readonly remove: (id: string) => boolean;
};

const COLUMNS = 'cast(id as text) as id, name, query';

export const createSavedViews = (db: DatabaseSync): SavedViews => {
  const all = db.prepare(`select ${COLUMNS} from saved_views order by position`);
  const insert = db.prepare(
    `insert into saved_views (name, query, position)
     select ?, ?, coalesce(max(position), 0) + 1 from saved_views returning ${COLUMNS}`,
  );
  const update = db.prepare(
    `update saved_views set name = coalesce(?, name), query = coalesce(?, query)
     where id = ? returning ${COLUMNS}`,
  );
  const remove = db.prepare('delete from saved_views where id = ?');
  return {
    list: () => all.all() as SavedView[],
    add: ({ name, query }) =>
      must(insert.get(name, query) as SavedView | undefined, 'The view was not saved'),
    change: (id, { name, query }) =>
      (update.get(name ?? null, query ?? null, id) as SavedView | undefined) ?? null,
    remove: (id) => remove.run(id).changes > 0,
  };
};
