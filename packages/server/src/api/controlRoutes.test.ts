import type { JobDetail } from '@leo/core/api';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { startApi } from './apiFixture';

let api: Awaited<ReturnType<typeof startApi>>;
beforeEach(async () => {
  api = await startApi();
});
afterEach(async () => {
  await api.close();
});

it('stops a job, and knows when there is none', async () => {
  const id = await api.run({ spec: [null] });
  expect((await api.post(`/api/jobs/${id}/stop`, {})).status).toBe(204);
  expect((await api.post('/api/jobs/99/stop', {})).status).toBe(404);
  expect(api.stopped).toEqual([id]);
});

describe('a message', () => {
  const say = (id: string, text: unknown) => api.post(`/api/jobs/${id}/message`, { text });
  /** A job that is in an agent's step, as far as the log knows. */
  const atWork = async () => {
    const jobId = await api.run({ spec: [null] });
    api.log.append({ jobId, type: 'answered', answer: { choice: 'Yes' } });
    return jobId;
  };

  it('is in the activity at once', async () => {
    const id = await atWork();
    expect((await say(id, ' Keep it small ')).status).toBe(204);
    const { activity, summary } = await api.get<JobDetail>(`/api/jobs/${id}`);
    expect(activity[0]?.text).toBe('You: Keep it small');
    expect(summary.status).toBe('running');
  });

  it('is refused with the reason when nobody hears it', async () => {
    const waiting = await say(await api.run({ spec: [null] }), 'Smaller');
    expect(waiting.status).toBe(409);
    expect(await waiting.json()).toEqual({ error: 'The job waits for your answer.' });
    const over = await say(await api.run({}), 'Smaller');
    expect(await over.json()).toEqual({ error: 'The job is over.' });
    expect((await say('99', 'Smaller')).status).toBe(404);
  });

  it.each([['  '], ['x'.repeat(10_001)], [7]])('has to be some words: %#', async (text) => {
    const id = await atWork();
    const before = api.log.eventsOf(id);
    expect((await say(id, text)).status).toBe(400);
    expect(api.log.eventsOf(id)).toEqual(before);
  });
});
