import { afterEach, describe, expect, it, vi } from 'vitest';

import { command, get, patch, post, remove } from './api';

afterEach(() => {
  vi.unstubAllGlobals();
});

const answerWith = (answer: () => Promise<Response>) => {
  const fetch = vi.fn(answer);
  vi.stubGlobal('fetch', fetch);
  return fetch;
};

it('gives the answer as a value', async () => {
  answerWith(() => Promise.resolve(Response.json({ ok: true })));
  expect(await get('/api/health')).toEqual({ value: { ok: true }, error: null });
});

it('takes an answer without a body', async () => {
  answerWith(() => Promise.resolve(new Response(null, { status: 204 })));
  expect(await post('/api/jobs/14/stop', {})).toEqual({ value: null, error: null });
});

it.each([
  [401, 'expired'],
  [404, 'missing'],
  [409, 'late'],
  [500, 'failed'],
])('gives a %i as a value too', async (status, error) => {
  answerWith(() => Promise.resolve(new Response('', { status })));
  expect(await get('/api/jobs')).toEqual({ value: null, error });
});

it.each([
  ['is out of reach', () => Promise.reject(new TypeError('Failed to fetch'))],
  ['answers with something else than JSON', () => Promise.resolve(new Response('<html>'))],
])('says so when Leo %s', async (_name, answer) => {
  answerWith(answer);
  expect(await get('/api/jobs')).toEqual({ value: null, error: 'failed' });
});

it('posts JSON', async () => {
  const fetch = answerWith(() => Promise.resolve(Response.json(null)));
  await post('/api/jobs/14/stop', { now: true });
  expect(fetch).toHaveBeenCalledWith('/api/jobs/14/stop', {
    method: 'POST',
    keepalive: true,
    headers: { 'content-type': 'application/json' },
    body: '{"now":true}',
  });
});

it('changes and deletes what Leo keeps', async () => {
  const fetch = answerWith(() => Promise.resolve(Response.json(null)));
  await patch('/api/views/1', { name: 'Mine' });
  await remove('/api/views/1');
  expect(fetch.mock.calls).toEqual([
    ['/api/views/1', expect.objectContaining({ method: 'PATCH', body: '{"name":"Mine"}' })],
    ['/api/views/1', { method: 'DELETE' }],
  ]);
});

describe('a command', () => {
  const pause = () => command('/api/jobs/14/pause', {});

  it('posts, and has nothing to say when it was taken', async () => {
    const fetch = answerWith(() => Promise.resolve(new Response(null, { status: 204 })));
    expect(await pause()).toBeNull();
    expect(fetch).toHaveBeenCalledWith(
      '/api/jobs/14/pause',
      expect.objectContaining({ method: 'POST', body: '{}' }),
    );
  });

  it('comes back with what is in the way', async () => {
    const error = 'The job is over.';
    answerWith(() => Promise.resolve(Response.json({ error }, { status: 409 })));
    expect(await pause()).toBe(error);
    answerWith(() => Promise.reject(new Error('offline')));
    expect(await pause()).toBe('Leo did not answer.');
    answerWith(() => Promise.resolve(new Response('Open Leo from its link', { status: 401 })));
    expect(await pause()).toBe('Leo did not answer.');
  });
});
