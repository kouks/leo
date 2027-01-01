import { existsSync } from 'node:fs';

import { expect } from '@playwright/test';

import { serveLeo } from './leoProcess';
import { test } from './leoTest';

test('fake jobs move by themselves and leave nothing behind', async ({ home, page }) => {
  const leo = await serveLeo(home, '--fake', '--port', '0');
  await page.goto(leo.link);
  const statusesAt = (target: string) =>
    page.evaluate(async (url) => {
      const jobs = (await (await fetch(url)).json()) as { readonly status: string }[];
      return jobs.map(({ status }) => status);
    }, target);
  const statuses = [
    ...(await statusesAt('/api/jobs')),
    ...(await statusesAt('/api/jobs?finished=true')),
  ];
  const all = ['done', 'failed', 'paused', 'running', 'stopped', 'waiting'];
  expect([...new Set(statuses)].sort()).toEqual(all);

  const moved = page.evaluate(
    () =>
      new Promise((resolve) => {
        const events = new EventSource('/api/events');
        events.onmessage = ({ data }) => {
          events.close();
          resolve(JSON.parse(String(data)));
        };
      }),
  );
  expect(await moved).toMatchObject({ type: 'job', job: { status: 'running' } });
  await leo.stop();
  expect(existsSync(home)).toBe(false);
});
