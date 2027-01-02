import { afterEach, describe, expect, it, vi } from 'vitest';

import { attempt, get, patch, post, remove } from './api';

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

describe('what Leo may refuse', () => {
  const pause = () => attempt('POST', '/api/jobs/14/pause', {});

  it('has no problem when it was done', async () => {
    const fetch = answerWith(() => Promise.resolve(new Response(null, { status: 204 })));
    expect(await pause()).toEqual({ value: null, problem: null });
    expect(fetch).toHaveBeenCalledWith(
      '/api/jobs/14/pause',
      expect.objectContaining({ method: 'POST', body: '{}' }),
    );
    answerWith(() => Promise.resolve(Response.json({ id: 'linear' })));
    expect((await attempt('PATCH', '/api/integrations/linear', {})).value).toEqual({
      id: 'linear',
    });
  });

  it('comes back with what is in the way', async () => {
    const problem = { error: 'Check the settings', fields: { apiKey: 'Fill this in' } };
    answerWith(() => Promise.resolve(Response.json(problem, { status: 400 })));
    expect(await pause()).toEqual({ value: null, problem });
    const silence = { value: null, problem: { error: 'Leo did not answer.' } };
    answerWith(() => Promise.reject(new Error('offline')));
    expect(await pause()).toEqual(silence);
    answerWith(() => Promise.resolve(new Response('Open Leo from its link', { status: 401 })));
    expect(await pause()).toEqual(silence);
  });
});
