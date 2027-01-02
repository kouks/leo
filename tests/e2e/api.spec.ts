import path from 'node:path';

import { expect } from '@playwright/test';

import { runLeo, serveLeo } from './leoProcess';
import { test } from './leoTest';
import { containersOf, volumesOf } from './docker';
import { getter, leoEnv, prepare } from './realJob';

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

type Ended = { readonly seq: number; readonly run: object; readonly end?: object };
type Line = { readonly kind: string; readonly text: string };
type Diff = { readonly files: readonly { readonly hunks: readonly (readonly Line[])[] }[] };

/** The lines that changed, as git marks them. */
const changedIn = ({ files }: Diff) =>
  files
    .flatMap(({ hunks }) => hunks.flat())
    .filter(({ kind }) => kind !== 'context')
    .map(({ kind, text }) => `${kind === 'add' ? '+' : '-'}${text}`);

test.describe('a real job', () => {
  test.use({ leoEnv });

  test('tells what each of its runs made', async ({ home, leo, ownersPage: page }) => {
    await runLeo(home, ['token'], 'sk-ant-oat01-fake\n');
    await runLeo(home, prepare(home, '# Fix sum\n\n- sum(1, 2) is 3\n').command);
    const get = getter(page, leo.link);
    const isDone = async () =>
      (await get<{ summary: { status: string } }>('/api/jobs/1')).summary.status;
    await expect.poll(isDone, { timeout: 25_000 }).toBe('done');

    // Its first build fails the lint, so it builds and checks twice.
    const { activity } = await get<{ activity: readonly Ended[] }>('/api/jobs/1');
    const ends = activity.filter(({ end }) => end !== undefined).reverse();
    const check = (name: string, exitCode: number) => expect.objectContaining({ name, exitCode });
    const change = { files: 1, added: 1, removed: 1 };
    const found = (lint: number) => [check('Tests', 0), check('Lint', lint), check('Types', 0)];
    const at = (step: string, round = 1) => ({ step, round });
    const spec = [{ kind: 'text', text: 'Make `sum` add.' }];
    expect(ends.slice(0, 6).map(({ run, end }) => ({ run, ...end }))).toEqual([
      expect.objectContaining({ run: at('spec'), spec: expect.arrayContaining(spec) }),
      expect.objectContaining({ run: at('build'), changes: change }),
      expect.objectContaining({ run: at('checks'), outcome: 'fail', checks: found(1) }),
      expect.objectContaining({ run: at('build', 2), changes: change }),
      expect.objectContaining({ run: at('checks', 2), outcome: 'pass', checks: found(0) }),
      expect.objectContaining({ run: at('review') }),
    ]);

    // What it changed is in Leo's own copy of the repository, and outlives the job's files.
    await expect.poll(() => [...containersOf(home), ...volumesOf(home)]).toEqual([]);
    const diff = async (query = '') => changedIn(await get<Diff>(`/api/jobs/1/diff${query}`));
    const [before, half, whole] = ['a - b;', 'a + b', 'a + b;'].map(
      (sum) => `export const sum = (a, b) => ${sum}`,
    );
    const [asked, first, , second] = ends.map(({ seq }) => `?run=${seq}`);
    expect(await diff(first)).toEqual([`-${before}`, `+${half}`]);
    expect(await diff(second)).toEqual([`-${half}`, `+${whole}`]);
    expect(await diff()).toEqual([`-${before}`, `+${whole}`]);
    const { origin } = new URL(leo.link);
    for (const run of [asked, '?run=1', '?run=main']) {
      expect((await page.request.get(`${origin}/api/jobs/1/diff${run}`)).status()).toBe(404);
    }
  });
});
