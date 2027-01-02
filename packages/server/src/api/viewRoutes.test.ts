import type { SavedView } from '@leo/core/api';
import { afterEach, beforeEach, expect, it } from 'vitest';

import { startApi } from './apiFixture';

let api: Awaited<ReturnType<typeof startApi>>;
beforeEach(async () => {
  api = await startApi();
});
afterEach(async () => {
  await api.close();
});

const SENT_BACK = { name: 'Sent back', query: 'rounds=2' };

const list = () => api.get<readonly SavedView[]>('/api/views');

it('saves, lists, renames, changes and deletes a view', async () => {
  expect(await list()).toEqual([]);
  const made = await api.post('/api/views', { ...SENT_BACK, name: '  Sent back ' });
  expect([made.status, await made.json()]).toEqual([201, { id: '1', ...SENT_BACK }]);
  await api.post('/api/views', { name: 'Everything', query: '' });

  const renamed = await api.send('PATCH', '/api/views/1', { name: 'Again' });
  expect([renamed.status, await renamed.json()]).toEqual([
    200,
    { id: '1', name: 'Again', query: 'rounds=2' },
  ]);
  await api.send('PATCH', '/api/views/1', { query: 'rounds=limit' });
  expect(await list()).toEqual([
    { id: '1', name: 'Again', query: 'rounds=limit' },
    { id: '2', name: 'Everything', query: '' },
  ]);

  expect((await api.send('DELETE', '/api/views/1', undefined)).status).toBe(204);
  expect(await list()).toEqual([{ id: '2', name: 'Everything', query: '' }]);
});

it.each([
  ['no query', { name: 'Sent back' }],
  ['a name of spaces', { ...SENT_BACK, name: '  ' }],
  ['a long name', { ...SENT_BACK, name: 'a'.repeat(41) }],
  ['a long query', { ...SENT_BACK, query: 'a'.repeat(2001) }],
  ['something else', { ...SENT_BACK, id: '7' }],
])('does not save a view with %s', async (_, body) => {
  expect((await api.post('/api/views', body)).status).toBe(400);
  expect(await list()).toEqual([]);
});

it.each([
  ['nothing', {}],
  ['a name of spaces', { name: '  ' }],
  ['a long query', { query: 'a'.repeat(2001) }],
  ['another id', { id: '7' }],
])('does not change a view to %s', async (_, body) => {
  await api.post('/api/views', SENT_BACK);
  expect((await api.send('PATCH', '/api/views/1', body)).status).toBe(400);
  expect(await list()).toEqual([{ id: '1', ...SENT_BACK }]);
});

it.each(['7', 'first'])('has no view %s', async (id) => {
  await api.post('/api/views', SENT_BACK);
  const change = await api.send('PATCH', `/api/views/${id}`, { name: 'Again' });
  const removal = await api.send('DELETE', `/api/views/${id}`, undefined);
  expect([change.status, removal.status]).toEqual([404, 404]);
  expect(await list()).toEqual([{ id: '1', ...SENT_BACK }]);
});

it('takes changes only from Leo’s own page', async () => {
  await api.post('/api/views', SENT_BACK);
  const target = new URL('/api/views/1', api.link);
  const headers = { cookie: api.cookie, origin: 'http://elsewhere.test' };
  expect((await fetch(target, { method: 'DELETE', headers })).status).toBe(403);
  expect(await list()).toHaveLength(1);
});
