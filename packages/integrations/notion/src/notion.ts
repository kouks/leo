import { defineIntegration, defineTool } from '@leo/integrations-sdk/defineIntegration';
import { z } from 'zod';

import { ask, CONFIG } from './ask';
import { findPage, page, readPage, searchPages } from './page';

const search = defineTool({
  id: 'search',
  name: 'Search',
  description: 'Searches the pages in Notion by their titles. Gives the title, ID and address.',
  inputSchema: z.strictObject({ query: z.string().min(1) }),
  run: async ({ query }, context) =>
    (await searchPages(query, context))
      .map(({ ref, title, url = '' }) => `${title} (${ref}, ${url})`)
      .join('\n'),
});

const read = defineTool({
  id: 'read-page',
  name: 'Read page',
  description: 'Reads a page in Notion, as Markdown.',
  inputSchema: z.strictObject({ page: z.string().describe("The page's ID or address") }),
  run: async (input, context) => {
    const found = await findPage(input.page, context);
    if (found === null) throw new Error(`"${input.page}" is not the ID or address of a page`);
    return `# ${found.title}\n\n${await readPage(found.ref, context)}`;
  },
});

/** Notion, through its HTTP API. */
export const notion = defineIntegration({
  id: 'notion',
  name: 'Notion',
  configSchema: CONFIG,
  inputs: [page],
  tools: [search, read],
  actions: [],
  check: async (context) => {
    await ask(context, { path: 'users/me', answer: z.object({ id: z.string() }) });
  },
});
