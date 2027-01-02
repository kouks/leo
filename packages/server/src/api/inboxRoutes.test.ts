import type { InboxEntry, JobDetail, JobSummary } from '@leo/core/api';
import { FAKE_SCENARIOS } from '@leo/core/fakeScenarios';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { startApi } from './apiFixture';

let api: Awaited<ReturnType<typeof startApi>>;
beforeEach(async () => {
  api = await startApi();
});
afterEach(async () => {
  await api.close();
});

const inbox = () => api.get<readonly InboxEntry[]>('/api/inbox');
const detail = (id: string) => api.get<JobDetail>(`/api/jobs/${id}`);
const resolve = (item: InboxEntry | undefined, answer: unknown) =>
  api.post(`/api/inbox/${item?.id}/resolve`, answer);

it('lists what waits, oldest first, with what a panel shows', async () => {
  expect(await inbox()).toEqual([]);
  await api.run(FAKE_SCENARIOS.sensitive);
  await api.run({});
  await api.run({ spec: [null] }, { inputs: {} });
  const [first, second, ...others] = await inbox();
  expect(others).toEqual([]);
  expect(first).toMatchObject({
    jobId: '1',
    jobName: 'CSV export',
    step: 'your_review',
    stepName: 'Your review',
    ask: {
      kind: 'question',
      prompt: 'Approve this change?',
      choices: [
        { id: 'approve', label: 'Approve' },
        { id: 'changes', label: 'Send back to Build', needsNote: true },
      ],
    },
  });
  expect(second).toMatchObject({ jobId: '3', jobName: 'Implement a feature', stepName: 'Spec' });
  expect(Date.parse(first?.raisedAt ?? '')).toBeLessThanOrEqual(Date.now());
});

it('has the open item on its job, with its kind on the summary', async () => {
  const id = await api.run({ spec: [null] });
  const [entry] = await inbox();
  const { item, summary } = await detail(id);
  expect(entry).toMatchObject({ ...item });
  expect(summary.waitingOn).toEqual({ kind: 'question', ask: 'Carry on like this?' });
  expect((await detail(await api.run({}))).item).toBeNull();
});

describe('an answer', () => {
  it('moves its job on, and takes the item away', async () => {
    const id = await api.run({ spec: [null] });
    const [item] = await inbox();
    const answer = await resolve(item, { text: '  Yes, but smaller ' });
    expect(answer.status).toBe(204);
    expect(await inbox()).toEqual([]);
    await expect.poll(async () => (await detail(id)).summary.status).toBe('done');
    const { activity, item: open } = await detail(id);
    expect(open).toBeNull();
    expect(activity.map(({ text }) => text)).toContain('You: Yes, but smaller');
  });

  it('counts once', async () => {
    const id = await api.run({ spec: [null] });
    const [item] = await inbox();
    await resolve(item, { choice: 'Yes' });
    await expect.poll(async () => (await detail(id)).summary.status).toBe('done');
    const before = api.log.eventsOf(id);
    const again = await resolve(item, { choice: 'No' });
    expect(again.status).toBe(409);
    const error = 'That does not wait for an answer any more.';
    expect(await again.json()).toEqual({ error });
    expect(api.log.eventsOf(id)).toEqual(before);
  });

  it.each([
    [{ choice: 'always' }, 'There is no choice "always".'],
    [{ choice: 'changes' }, '"Send back to Build" needs a note.'],
    [{ choice: 'changes', note: ' ' }, '"Send back to Build" needs a note.'],
    [{ text: 'Fine' }, 'This takes one of its choices, not free text.'],
    [{}, 'Invalid input'],
    [{ choice: 'approve', text: 'Both' }, 'Invalid input'],
    [{ choice: 'changes', note: 'x'.repeat(10_001) }, 'Too big'],
  ])('has to fit its item: %j', async (answer, problem) => {
    await api.run(FAKE_SCENARIOS.sensitive);
    const [item] = await inbox();
    const refused = await resolve(item, answer);
    expect(refused.status).toBe(400);
    expect(await refused.json()).toMatchObject({
      error: expect.stringContaining(problem) as string,
    });
    expect(await inbox()).toEqual([item]);
  });

  it('cannot be empty', async () => {
    await api.run({ spec: [null] });
    const [item] = await inbox();
    expect((await resolve(item, { text: '  ' })).status).toBe(400);
  });
});

it('counts what waits without the items', async () => {
  await api.run({ spec: [null] });
  await api.run({ spec: [null] });
  const jobs = await api.get<readonly JobSummary[]>('/api/jobs');
  expect(jobs.filter(({ waitingOn }) => waitingOn !== null)).toHaveLength(2);
});
