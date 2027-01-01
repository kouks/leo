import path from 'node:path';

import { expect } from '@playwright/test';

import { runLeo, serveLeo } from './leoProcess';
import { test } from './leoTest';

test('jobs outlive the Leo that ran them', async ({ home, page }) => {
  await (await serveLeo(home, '--port', '0')).stop();
  const database = ['--db', path.join(home, 'leo.db')];
  for (const scenario of ['happy', 'sensitive']) {
    const { code } = await runLeo(
      home,
      'run',
      'implement-feature',
      '--fake',
      scenario,
      ...database,
    );
    expect(code).toBe(0);
  }

  const leo = await serveLeo(home, '--port', '0');
  await page.goto(leo.link);
  const get = (target: string) =>
    page.evaluate(async (url) => (await fetch(url)).json() as Promise<unknown>, target);

  const ask = 'Approve this change?';
  const waiting = { id: '2', status: 'waiting', waitingOn: { kind: 'review', ask } };
  expect(await get('/api/jobs')).toEqual([expect.objectContaining(waiting)]);
  const done = { id: '1', status: 'done' };
  expect(await get('/api/jobs?finished=true')).toEqual([expect.objectContaining(done)]);
  const told = expect.arrayContaining([
    expect.objectContaining({ text: 'Checks passed' }),
  ]) as unknown;
  expect(await get('/api/jobs/1')).toMatchObject({ summary: done, activity: told });
  await leo.stop();
});
