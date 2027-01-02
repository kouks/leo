import { afterEach, expect, it, vi } from 'vitest';

import { createCell } from './cell';
import { type Answers, stubLeo } from './leoServerFixture';
import { EMPTY, type LeoState } from './leoState';
import { createViewActions } from './viewActions';

afterEach(() => {
  vi.unstubAllGlobals();
});

const FIRST = { id: '1', name: 'acme/web', query: 'repository=acme%2Fweb' };
const SECOND = { id: '2', name: 'Sent back', query: 'rounds=2' };
const GONE = 404;
const BROKEN = 500;

const setup = (answers: Answers) => {
  stubLeo(answers);
  const state = createCell<LeoState>({ ...EMPTY, views: [FIRST, SECOND] });
  return { ...createViewActions(state), views: () => state.get().views };
};

it('adds a view after the others', async () => {
  const made = { id: '3', name: 'Failed', query: 'status=failed' };
  const { create, views } = setup({ 'POST /api/views': made });
  expect(await create({ name: 'Failed', query: 'status=failed' })).toEqual(made);
  expect(views()).toEqual([FIRST, SECOND, made]);
});

it('changes a view where it is', async () => {
  const renamed = { ...FIRST, name: 'Web' };
  const { change, views } = setup({ 'PATCH /api/views/1': renamed });
  expect(await change('1', { name: 'Web' })).toBe(true);
  expect(views()).toEqual([renamed, SECOND]);
});

it('deletes a view, also one that is gone already', async () => {
  const { remove, views } = setup({ 'DELETE /api/views/1': null, 'DELETE /api/views/2': GONE });
  expect(await remove('1')).toBe(true);
  expect(views()).toEqual([SECOND]);
  expect(await remove('2')).toBe(true);
  expect(views()).toEqual([]);
});

it('leaves the views as they are when Leo does not do it', async () => {
  const { create, change, remove, views } = setup({
    'POST /api/views': BROKEN,
    'PATCH /api/views/1': GONE,
    'DELETE /api/views/1': BROKEN,
  });
  expect(await create({ name: 'Failed', query: '' })).toBeNull();
  expect(await change('1', { name: 'Web' })).toBe(false);
  expect(await remove('1')).toBe(false);
  expect(views()).toEqual([FIRST, SECOND]);
});
