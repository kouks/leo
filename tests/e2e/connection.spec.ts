import { expect } from '@playwright/test';

import { flakyProxyTo } from './flakyNetwork';
import { serveLeo } from './leoProcess';
import { expectAccessible, test } from './leoTest';

test('a lost connection comes back by itself', async ({ browser, leo }) => {
  const network = await flakyProxyTo(leo.link);
  const context = await browser.newContext({ proxy: { server: network.server } });
  const page = await context.newPage();
  await page.goto(leo.link);
  await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible();
  const reconnecting = page.getByText('Reconnecting');
  await expect(reconnecting).toBeHidden();

  network.cut();
  await expect(reconnecting).toBeVisible();
  network.mend();
  await expect(reconnecting).toBeHidden();
  await context.close();
  network.close();
});

test('after a restart the page says how to get back in', async ({ home, page }) => {
  const first = await serveLeo(home, ['--port', '0']);
  await page.goto(first.link);
  await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible();
  const { port } = new URL(first.link);
  await first.stop();

  const second = await serveLeo(home, ['--port', port]);
  await expect(page.getByRole('heading', { name: 'Session expired' })).toBeVisible();
  await expectAccessible(page);
  await page.goto(second.link);
  await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible();
  await second.stop();
});
