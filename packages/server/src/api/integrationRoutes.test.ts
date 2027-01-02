import type { StreamMessage } from '@leo/core/api';
import { must } from '@leo/core/assert';
import type { IntegrationSummary } from '@leo/core/integrationApi';
import { afterEach, beforeEach, expect, it } from 'vitest';

import { startApi } from './apiFixture';

let api: Awaited<ReturnType<typeof startApi>>;
beforeEach(async () => {
  api = await startApi();
});
afterEach(async () => {
  await api.close();
});

const list = () => api.get<readonly IntegrationSummary[]>('/api/integrations');
const change = async (id: string, body: unknown) => {
  const response = await api.send('PATCH', `/api/integrations/${id}`, body);
  return [response.status, await response.json()] as const;
};

it('lists the integrations, sets one up and switches it on', async () => {
  expect((await list()).map(({ id, isEnabled }) => [id, isEnabled])).toEqual([
    ['github', false],
    ['linear', false],
    ['notion', false],
  ]);
  const [status, linear] = await change('linear', { config: { apiKey: 'lin_1' }, isEnabled: true });
  expect(status).toBe(200);
  expect(linear).toEqual((await list())[1]);
  expect(linear).toMatchObject({ isEnabled: true, isConfigured: true });
  expect(JSON.stringify(await list())).not.toContain('lin_1');
});

it('says what is wrong with each field, and keeps nothing', async () => {
  expect(await change('linear', { config: { apiKey: '' } })).toEqual([
    400,
    { error: 'Check the settings', fields: { apiKey: 'Fill this in' } },
  ]);
});

it('says why an integration can’t be switched on', async () => {
  expect(await change('linear', { isEnabled: true })).toEqual([
    409,
    { error: 'Linear is not set up yet' },
  ]);
  expect(await change('linear', { config: { apiKey: 'wrong' } })).toEqual([
    409,
    { error: 'Linear does not know the key "•••"' },
  ]);
});

it.each([
  ['nothing', {}],
  ['a config that is not text', { config: { apiKey: 7 } }],
  ['something else', { isEnabled: true, name: 'Lin' }],
])('does not take %s', async (_, body) => {
  expect((await change('linear', body))[0]).toBe(400);
});

it('knows no other integration', async () => {
  expect((await change('slack', { isEnabled: true }))[0]).toBe(404);
});

/** What the stream sends first, without what opens it. */
const listen = async (headers: Record<string, string> = {}) => {
  const { body } = await api.ask('/api/events', headers);
  const reader = must(body, 'No stream').pipeThrough(new TextDecoderStream()).getReader();
  return async () => {
    let text = '';
    while (!text.includes('data: ')) text += (await reader.read()).value ?? '';
    await reader.cancel();
    const [, line = '', data = ''] = /\n\n(.*)data: (.*)\n\n/s.exec(text) ?? [];
    return { line, message: JSON.parse(data) as StreamMessage };
  };
};

it('tells every page of a change, without an id that would hide the jobs’ messages', async () => {
  const first = await listen();
  await change('github', { isEnabled: true });
  expect(await first()).toEqual({
    line: '',
    message: { type: 'integrations', integrations: await list() },
  });
});

it('tells a page that was away how they are now', async () => {
  const first = await listen({ 'last-event-id': '0' });
  expect((await first()).message).toEqual({ type: 'integrations', integrations: await list() });
});
