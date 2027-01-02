import type { FoundInput, Integration } from '@leo/core/integration';
import { secret, text } from '@leo/integrations-sdk/configFields';
import {
  defineAction,
  defineIntegration,
  defineTool,
  type InputType,
} from '@leo/integrations-sdk/defineIntegration';
import { z } from 'zod';

import { CAST } from './cast';

const TICKETS: readonly FoundInput[] = CAST.map(({ source, name }) => ({
  ref: source,
  title: name,
  url: `https://linear.app/acme/issue/${source}`,
}));

const PAGES: readonly FoundInput[] = ['Export guidelines', 'Data model'].map((title, index) => {
  const id = `1c9f2e70-5b1a-80d3-9a4e-d2f6b8a07c1${index + 1}`;
  return { ref: id, title, url: `https://www.notion.so/${id.replaceAll('-', '')}` };
});

const REPOSITORIES: readonly FoundInput[] = ['acme/web', 'acme/api'].map((name) => ({
  ref: name,
  title: name,
  url: `https://github.com/${name}`,
}));

const matching = (query: string, all: readonly FoundInput[]) =>
  all.filter(({ title }) => title.toLowerCase().includes(query.toLowerCase()));

const inputOf = (id: string, name: string, all: readonly FoundInput[]): InputType => ({
  id,
  name,
  resolve: (ref) => Promise.resolve(all.find((each) => each.ref === ref) ?? null),
  search: (query) => Promise.resolve(matching(query, all)),
});

/** One that has something to read. */
const textOf = (...about: Parameters<typeof inputOf>): InputType => ({
  ...inputOf(...about),
  snapshot: ({ title }) => Promise.resolve(`What ${title} says.`),
});

const searchIn = (description: string, all: readonly FoundInput[]) =>
  defineTool({
    id: 'search',
    name: 'Search',
    description,
    inputSchema: z.strictObject({ query: z.string() }),
    run: ({ query }) =>
      Promise.resolve(
        matching(query, all)
          .map(({ ref, title }) => `${ref} ${title}`)
          .join('\n'),
      ),
  });

const comment = defineAction({
  id: 'comment',
  name: 'Comment',
  description: 'Comments on a ticket.',
  inputSchema: z.strictObject({ ticket: z.string(), body: z.string() }),
  outcomes: ['ok'],
  run: () => Promise.resolve('ok' as const),
});

/** What the owner of the made-up jobs has set up. */
export const FAKE_SETTINGS = {
  github: { owner: 'acme' },
  linear: { apiKey: 'made up', team: 'LIN' },
  notion: { token: 'made up' },
};

/** Stand-ins for the outside services, with the made-up jobs' tickets. They reach nothing. */
export const FAKE_INTEGRATIONS: readonly Integration[] = [
  defineIntegration({
    id: 'github',
    name: 'GitHub',
    configSchema: z.strictObject({ owner: text('Default organization').exactOptional() }),
    inputs: [inputOf('repository', 'Repository', REPOSITORIES)],
    tools: [],
    actions: [],
  }),
  defineIntegration({
    id: 'linear',
    name: 'Linear',
    configSchema: z.strictObject({
      apiKey: secret('API key'),
      team: text('Default team').exactOptional(),
    }),
    inputs: [{ ...textOf('ticket', 'Ticket', TICKETS), isTyped: true }],
    tools: [searchIn('Searches the tickets.', TICKETS)],
    actions: [comment],
    check: ({ config: { apiKey } }) =>
      apiKey === 'wrong'
        ? Promise.reject(new Error(`Linear does not know the key "${apiKey}"`))
        : Promise.resolve(),
  }),
  defineIntegration({
    id: 'notion',
    name: 'Notion',
    configSchema: z.strictObject({ token: secret('API token') }),
    inputs: [textOf('page', 'Page', PAGES)],
    tools: [searchIn('Searches the pages.', PAGES)],
    actions: [],
  }),
];
