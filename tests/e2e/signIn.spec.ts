import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';

import { expect } from '@playwright/test';

import { runLeo, serveLeo } from './leoProcess';
import { expectAccessible, test } from './leoTest';

const dashboard = { name: 'Dashboard', level: 1 };

test('the link opens the dashboard, and a reload stays signed in', async ({ leo, ownersPage }) => {
  await expect(ownersPage).toHaveURL(new URL('/', leo.link).href);
  await expect(ownersPage.getByRole('heading', dashboard)).toBeVisible();
  await expectAccessible(ownersPage);
  await ownersPage.reload();
  await expect(ownersPage.getByRole('heading', dashboard)).toBeVisible();
});

test('without the link there is nothing to see', async ({ leo, page }) => {
  for (const path of ['/', '/api/health', '/open?token=guess']) {
    const response = await page.goto(new URL(path, leo.link).href);
    expect(response?.status()).toBe(401);
  }
  await expect(page.locator('body')).toHaveText('Open the link that `leo serve` printed.');
});

test('a page of another program on this computer gets nothing', async ({ leo, ownersPage }) => {
  // The browser sends it Leo's cookie: cookies are shared between the ports of a host.
  const other = createServer((_request, response) => response.end('<!doctype html>'));
  await new Promise<void>((resolve) => other.listen(0, '127.0.0.1', resolve));
  const page = await ownersPage.context().newPage();
  await page.goto(`http://127.0.0.1:${(other.address() as AddressInfo).port}/`);

  const health = new URL('/api/health', leo.link).href;
  const read = page.evaluate(
    async (url) => (await fetch(url, { credentials: 'include' })).text(),
    health,
  );
  await expect(read).rejects.toThrow('Failed to fetch');
  const answer = page.waitForResponse((response) => response.request().method() === 'POST');
  await page.evaluate(
    (url) => fetch(url, { method: 'POST', mode: 'no-cors', credentials: 'include' }),
    health,
  );
  expect((await answer).status()).toBe(403);
  other.close();
});

test('the page can follow what happens', async ({ ownersPage }) => {
  const opened = ownersPage.evaluate(
    () =>
      new Promise((resolve) => {
        const events = new EventSource('/api/events');
        events.onopen = () => {
          events.close();
          resolve('open');
        };
        events.onerror = () => {
          resolve('refused');
        };
      }),
  );
  expect(await opened).toBe('open');
});

test('a restart needs its new link', async ({ home, page }) => {
  const first = await serveLeo(home, ['--port', '0']);
  const { origin, port } = new URL(first.link);
  await page.goto(first.link);
  await first.stop();

  const second = await serveLeo(home, ['--port', port]);
  expect((await page.goto(origin))?.status()).toBe(401);
  await page.goto(second.link);
  await expect(page.getByRole('heading', dashboard)).toBeVisible();
  await second.stop();
});

test('one data folder takes one Leo', async ({ home, leo }) => {
  const second = await runLeo(home, ['serve', '--port', '0']);
  expect(second).toMatchObject({ code: 1, complaints: `Another Leo is using ${home}.\n` });
  expect((await fetch(new URL('/', leo.link))).status).toBe(401);
});
