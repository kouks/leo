import path from 'node:path';

import { expect } from '@playwright/test';

import { runLeo, serveLeo } from './leoProcess';
import { test } from './leoTest';

test('jobs outlive the Leo that ran them', async ({ home, page }) => {
  await (await serveLeo(home, ['--port', '0'])).stop();
  const database = ['--db', path.join(home, 'leo.db')];
  for (const scenario of ['happy', 'sensitive']) {
    const { code } = await runLeo(home, [
      'run',
      'implement-feature',
      '--fake',
      scenario,
      ...database,
    ]);
    expect(code).toBe(0);
  }

  const leo = await serveLeo(home, ['--port', '0']);
  await page.goto(leo.link);
  const get = (target: string) =>
    page.evaluate(async (url) => (await fetch(url)).json() as Promise<unknown>, target);

  const ask = 'Approve this change?';
  const waiting = { id: '2', status: 'waiting', waitingOn: { kind: 'question', ask } };
  expect(await get('/api/jobs')).toEqual([expect.objectContaining(waiting)]);
  const done = { id: '1', status: 'done' };
  const finished = { jobs: [expect.objectContaining(done)], hasMore: false };
  expect(await get('/api/jobs?finished=true')).toEqual(finished);
  const told = expect.arrayContaining([
    expect.objectContaining({ text: 'Passed', run: { step: 'checks', round: 1 } }),
  ]) as unknown;
  expect(await get('/api/jobs/1')).toMatchObject({ summary: done, activity: told });

  // A page that saw the first event and lost its connection gets the rest of both jobs.
  const missed = await page.evaluate(async (since) => {
    const response = await fetch('/api/events', { headers: { 'last-event-id': since } });
    const reader = response.body?.pipeThrough(new TextDecoderStream()).getReader();
    let text = '';
    while (!text.includes('"status":"waiting"')) text += (await reader?.read())?.value ?? '';
    await reader?.cancel();
    return [...text.matchAll(/^id: (\d+)\ndata/gm)].map(([, id]) => Number(id));
  }, '1');
  expect(missed).toEqual(Array.from({ length: 30 }, (_, index) => index + 2));
  await leo.stop();
});
