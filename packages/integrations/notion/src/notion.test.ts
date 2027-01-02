import type { IntegrationContext } from '@leo/integrations-sdk/defineIntegration';
import { describe, expect, it, onTestFinished, vi } from 'vitest';

import { notion } from './notion';
import { page, pageIn } from './page';

const CONTEXT: IntegrationContext = {
  config: { token: 'ntn_1' },
  signal: new AbortController().signal,
};
const ID = '0ba1c2d3-e4f5-4a6b-8c7d-9e0f1a2b3c4d';
const SHORT = ID.replaceAll('-', '');
const URL = `https://app.notion.com/p/${SHORT}`;
const FOUND = { ref: ID, title: 'Export guidelines', url: URL };

const pageOf = (name: string, title: readonly string[]) => ({
  object: 'page',
  id: ID,
  url: URL,
  in_trash: false,
  properties: {
    Status: { id: 'a', type: 'status', status: { name: 'Done' } },
    [name]: { id: 'title', type: 'title', title: title.map((plain_text) => ({ plain_text })) },
  },
});
const PAGE = pageOf('title', ['Export ', 'guidelines']);
const markdownOf = (markdown: string, truncated = false) => ({
  object: 'page_markdown',
  id: ID,
  markdown,
  truncated,
  unknown_block_ids: [],
});

/** Answers in Notion's place, one after the other. Returns what Notion was asked. */
const standInNotion = (...answers: readonly (object | Response)[]) => {
  const left = [...answers];
  const fetched = vi.fn<(url: string, request: RequestInit) => Promise<Response>>(() => {
    const answer = left.shift();
    if (answer === undefined) return Promise.reject(new Error('Not expected'));
    return Promise.resolve(answer instanceof Response ? answer : Response.json(answer));
  });
  vi.stubGlobal('fetch', fetched);
  onTestFinished(() => {
    vi.unstubAllGlobals();
  });
  return () => fetched.mock.calls.map(([url, { body }]) => [url, body]);
};

const refusal = (status: number, code: string, message: string) =>
  Response.json({ object: 'error', status, code, message }, { status });

describe('the ID of a page', () => {
  it.each([
    ID,
    ` ${SHORT.toUpperCase()} `,
    URL,
    `https://www.notion.so/acme/Export-guidelines-${SHORT}?pvs=4#abc`,
    `https://acme.notion.site/Export-${SHORT}`,
    `https://www.notion.so/acme/${'f'.repeat(32)}?v=${'e'.repeat(32)}&p=${SHORT}&pm=s`,
  ])('is in "%s"', (text) => {
    expect(pageIn(text)).toBe(ID);
  });

  it.each([
    '',
    'Export guidelines',
    `${SHORT}0`,
    `https://example.com/${SHORT}`,
    `https://example.com/notion.so/${SHORT}`,
    'https://www.notion.so/acme',
  ])('is not in "%s"', (text) => {
    expect(pageIn(text)).toBeNull();
  });
});

describe('a page', () => {
  it('is found by its address, with its title', async () => {
    const calls = standInNotion(PAGE, pageOf('Name', []));
    expect(await page.resolve(URL, CONTEXT)).toEqual(FOUND);
    expect(await page.resolve(ID, CONTEXT)).toEqual({ ...FOUND, title: 'Untitled' });
    expect(calls()[0]).toEqual([`https://api.notion.com/v1/pages/${ID}`, undefined]);
  });

  it('is not found by what is no address, without asking Notion', async () => {
    const calls = standInNotion();
    expect(await page.resolve('the guidelines', CONTEXT)).toBeNull();
    expect(calls()).toEqual([]);
  });

  it('says that it may not be shared when Notion has none', async () => {
    standInNotion(refusal(404, 'object_not_found', `Could not find page with ID: ${ID}.`));
    await expect(page.resolve(ID, CONTEXT)).rejects.toThrow('not shared with the connection');
  });

  it('is searched by its title', async () => {
    const partial = { object: 'page', id: ID };
    const calls = standInNotion({ results: [PAGE, partial] }, { results: [] });
    expect(await page.search(' export ', CONTEXT)).toEqual([FOUND]);
    await page.search('', CONTEXT);
    const pages = { filter: { property: 'object', value: 'page' }, page_size: 20 };
    expect(calls().map(([, body]) => JSON.parse(body as string) as unknown)).toEqual([
      { query: 'export', ...pages },
      pages,
    ]);
  });

  it('is copied as Markdown', async () => {
    const calls = standInNotion(markdownOf('## Columns\n\nAll of them.'));
    expect(await page.snapshot?.(FOUND, CONTEXT)).toBe('## Columns\n\nAll of them.');
    expect(calls()[0]?.[0]).toBe(`https://api.notion.com/v1/pages/${ID}/markdown`);
  });

  it('marks what is left out of its copy', async () => {
    const markdown = [
      '<unknown url="https://notion.com/a#b" alt="link_preview" />',
      '<unknown url="https://notion.com/a#c"/>',
      '<page url="https://app.notion.com/p/1" color="red">Old rules</page>',
      '<callout icon="!">Careful</callout>',
    ].join('\n');
    standInNotion(markdownOf(markdown, true));
    expect(await page.snapshot?.(FOUND, CONTEXT)).toBe(
      [
        '[Left out: link preview]',
        '[Left out: something]',
        '[Old rules](https://app.notion.com/p/1) (a page of its own, left out)',
        '<callout icon="!">Careful</callout>',
        '',
        '[Left out: the rest of this long page]',
      ].join('\n'),
    );
  });
});

describe('the tools', () => {
  const [search, read] = notion.tools;

  it('search the pages', async () => {
    standInNotion({ results: [PAGE] });
    expect(await search?.run({ query: 'export' }, CONTEXT)).toBe(
      `Export guidelines (${ID}, ${URL})`,
    );
  });

  it('read one', async () => {
    standInNotion(PAGE, markdownOf('All of them.'));
    expect(await read?.run({ page: URL }, CONTEXT)).toBe('# Export guidelines\n\nAll of them.');
    await expect(read?.run({ page: 'it' }, CONTEXT)).rejects.toThrow('"it" is not');
  });
});

describe('the check', () => {
  it('sends the token, and passes when Notion knows it', async () => {
    standInNotion({ object: 'user', id: ID, type: 'bot' });
    await notion.check?.(CONTEXT);
    expect(vi.mocked(fetch).mock.calls[0]?.[1]?.headers).toMatchObject({
      authorization: 'Bearer ntn_1',
      'notion-version': '2026-12-01',
    });
  });

  it('says what is wrong', async () => {
    standInNotion(
      // What Notion answered to a made-up token.
      refusal(401, 'unauthorized', 'API token is invalid.'),
      refusal(429, 'rate_limited', 'You have been rate limited.'),
      new Response('<h1>Bad gateway</h1>', { status: 502 }),
    );
    const check = () => notion.check?.(CONTEXT);
    await expect(check()).rejects.toThrow(/^Notion does not accept the API token$/);
    await expect(check()).rejects.toThrow(/^Notion: You have been rate limited.$/);
    await expect(check()).rejects.toThrow(/^Notion failed to answer \(502\)$/);
  });
});
