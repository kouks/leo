import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { AxeBuilder } from '@axe-core/playwright';
import { expect, type Page, test as base } from '@playwright/test';

import { removeAll } from './docker';
import { type Env, type RunningLeo, serveLeo } from './leoProcess';

type Options = {
  /** What `leo serve` gets besides its port. */
  readonly leoArgs: readonly string[];
  /** What is in its environment besides the test's own. */
  readonly leoEnv: Env;
};

type Fixtures = {
  /** An empty data folder. */
  readonly home: string;
  /** A Leo of the test's own. */
  readonly leo: RunningLeo;
  /** A page signed in to it. An error in its console fails the test. */
  readonly ownersPage: Page;
};

const DROPPED = 'net::ERR_NETWORK_CHANGED';
const REFUSED = /^Failed to load resource: .* status of (?:400|409) /;
/** What the owner types may stand for nothing. */
const FINDS = '/api/inputs/resolve?';

const LOST_FOR_GOOD = /\/assets\/|\/api\/inputs\/|\/api\/jobs$/;

/** Loads a page again if Chromium dropped it. */
const loadAgain = (page: Page): Page['goto'] => {
  const goto = page.goto.bind(page);
  return async (...to) => {
    for (;;) {
      try {
        return await goto(...to);
      } catch (error) {
        if (!String(error).includes(DROPPED)) throw error;
        // The network may not be done changing, nor Chromium with its own page about it.
        await page.waitForTimeout(500);
      }
    }
  };
};

export const test = base.extend<Options & Fixtures>({
  leoArgs: [[], { option: true }],
  leoEnv: [{}, { option: true }],
  home: async ({ browserName }, provide) => {
    const folder = mkdtempSync(path.join(tmpdir(), `leo-${browserName}-`));
    const home = path.join(folder, 'home');
    await provide(home);
    removeAll(home);
    rmSync(folder, { recursive: true });
  },
  leo: async ({ home, leoArgs, leoEnv }, provide) => {
    const leo = await serveLeo(home, ['--port', '0', ...leoArgs], leoEnv);
    await provide(leo);
    await leo.stop();
  },
  page: async ({ page }, provide) => {
    // Chromium drops its requests when a test beside this one adds a Docker network or takes one
    // away. The app asks Leo again for its data, but a lost page or stylesheet stays lost, and so
    // does what the owner looks up or starts. Playwright's own requests are not dropped.
    await page.route(LOST_FOR_GOOD, async (route) => {
      // None once the test has stopped its Leo.
      const response = await route.fetch().catch(() => null);
      await (response === null ? route.abort() : route.fulfill({ response }));
    });
    page.goto = loadAgain(page);
    page.reload = (options) => page.goto(page.url(), options);
    await provide(page);
    await page.unrouteAll({ behavior: 'ignoreErrors' });
  },
  ownersPage: async ({ leo, page }, provide) => {
    const problems: string[] = [];
    page.on('console', (message) => {
      // See `page`: the app asks again. And when Leo refuses something, the app says so itself.
      const isSaid = REFUSED.test(message.text()) || message.location().url.includes(FINDS);
      if (message.text().includes(DROPPED) || isSaid) return;
      if (['error', 'warning'].includes(message.type())) problems.push(message.text());
    });
    page.on('pageerror', (error) => problems.push(error.message));
    await page.goto(leo.link);
    await provide(page);
    expect(problems).toEqual([]);
  },
});

/**
 * Scans the screen for WCAG 2.2 AA. It stops what moves: axe can't read a line half faded in. A job
 * can switch a button on in the middle of a scan, which looks like a fault, so a fault has to last.
 */
export const expectAccessible = async (page: Page): Promise<void> => {
  await page.addStyleTag({ content: '* { animation: none !important; }' });
  const tags = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];
  await expect(async () => {
    const { violations } = await new AxeBuilder({ page }).withTags(tags).analyze();
    expect(violations).toEqual([]);
  }).toPass({ timeout: 5_000 });
};
