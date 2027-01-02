import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { afterEach, beforeEach, expect, it } from 'vitest';

import { openDatabase } from './database';
import { createSavedViews } from './savedViews';

let folder = '';
beforeEach(() => {
  folder = mkdtempSync(path.join(tmpdir(), 'leo-views-'));
});
afterEach(() => {
  rmSync(folder, { recursive: true });
});

/** Opens the same database every time. */
const open = () => {
  const db = openDatabase(path.join(folder, 'leo.db'));
  return { db, views: createSavedViews(db) };
};

const SENT_BACK = { name: 'Sent back', query: 'rounds=2' };
const FAILED = { name: 'Failed', query: 'status=failed' };

it('keeps the views in the order they were saved in, also after a restart', () => {
  const { db, views } = open();
  expect(views.add(SENT_BACK)).toEqual({ id: '1', ...SENT_BACK });
  views.add(FAILED);
  db.close();

  const again = open();
  expect(again.views.list()).toEqual([
    { id: '1', ...SENT_BACK },
    { id: '2', ...FAILED },
  ]);
  again.db.close();
});

it('changes only what it is told to', () => {
  const { db, views } = open();
  views.add(SENT_BACK);
  views.add(FAILED);
  expect(views.change('1', { name: 'Again' })).toEqual({
    id: '1',
    name: 'Again',
    query: 'rounds=2',
  });
  expect(views.change('1', { query: '' })).toEqual({ id: '1', name: 'Again', query: '' });
  expect(views.change('3', { name: 'Again' })).toBeNull();
  expect(views.list()).toEqual([
    { id: '1', name: 'Again', query: '' },
    { id: '2', ...FAILED },
  ]);
  db.close();
});

it('does not give a deleted view’s id to another one', () => {
  const { db, views } = open();
  views.add(SENT_BACK);
  expect(views.remove('1')).toBe(true);
  expect(views.remove('1')).toBe(false);
  expect(views.add(FAILED).id).toBe('2');
  db.close();
});

it('has a place in a database from before there were any', () => {
  const old = open();
  old.db.exec('drop table saved_views; drop table integrations; pragma user_version = 2');
  old.db.close();

  const { db, views } = open();
  expect(views.list()).toEqual([]);
  expect(views.add(SENT_BACK).id).toBe('1');
  db.close();
});
