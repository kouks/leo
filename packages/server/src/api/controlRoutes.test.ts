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

/** A job that is in an agent's step, as far as the log knows. */
const atWork = async () => {
  const jobId = await api.run({ spec: [null] });
  api.log.append({ jobId, type: 'answered', answer: { choice: 'Yes' } });
  return jobId;
};
const control = (id: string, action: string) => api.post(`/api/jobs/${id}/${action}`, {});
const detail = (id: string) => api.get<JobDetail>(`/api/jobs/${id}`);

it.each([
  ['stop', 'stopped', 'Stopped by you'],
  ['pause', 'paused', 'Paused by you'],
  ['interrupt', 'paused', 'Interrupted by you'],
])('takes %s, and says so in the activity', async (action, status, line) => {
  const id = await atWork();
  expect((await control(id, action)).status).toBe(204);
  const { summary, activity } = await detail(id);
  expect(summary.status).toBe(status);
  expect(activity[0]?.text).toBe(line);
  const again = await control(id, action);
  expect(again.status).toBe(409);
  expect(await again.json()).toEqual({
    error: status === 'stopped' ? 'The job is over.' : 'The job is paused.',
  });
});

it('resumes a paused job, and no other', async () => {
  const id = await atWork();
  expect(await (await control(id, 'resume')).json()).toEqual({ error: 'The job is not paused.' });
  await control(id, 'pause');
  expect((await control(id, 'resume')).status).toBe(204);
  await expect.poll(async () => (await detail(id)).summary.status).toBe('done');
  const { activity } = await detail(id);
  expect(activity.map(({ text }) => text)).toContain('Resumed');
});

it.each(['stop', 'pause', 'interrupt', 'resume'])('has no job 99 to %s', async (action) => {
  expect((await control('99', action)).status).toBe(404);
});

describe('a message', () => {
  const say = (id: string, text: unknown) => api.post(`/api/jobs/${id}/message`, { text });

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
