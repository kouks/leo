import { must } from '@leo/core/assert';
import type { Integration, ResolvedInput } from '@leo/core/integration';
import { secret, text } from '@leo/integrations-sdk/configFields';
import {
  defineAction,
  defineIntegration,
  defineTool,
  type InputType,
} from '@leo/integrations-sdk/defineIntegration';
import { z } from 'zod';

import { CAST } from './cast';

const TICKETS: readonly ResolvedInput[] = CAST.map(({ source, name }) => ({
  ref: source,
  title: name,
  url: `https://linear.app/acme/issue/${source}`,
}));

const PAGES: readonly ResolvedInput[] = ['Export guidelines', 'Data model'].map((title, index) => ({
  ref: `page-${index + 1}`,
  title,
  url: `https://www.notion.so/page-${index + 1}`,
}));

const REPOSITORIES: readonly ResolvedInput[] = ['acme/web', 'acme/api'].map((name) => ({
  ref: name,
  title: name,
  url: `https://github.com/${name}`,
}));

const inputOf = (id: string, name: string, all: readonly ResolvedInput[]): InputType => ({
  id,
  name,
  resolve: async (ref) =>
    Promise.resolve(
      must(
        all.find((each) => each.ref === ref),
        `No ${name.toLowerCase()} "${ref}"`,
      ),
    ),
  snapshot: async ({ title }) => Promise.resolve(`What ${title} says.`),
});

const searchIn = (description: string, all: readonly ResolvedInput[]) =>
  defineTool({
    id: 'search',
    name: 'Search',
    description,
    inputSchema: z.strictObject({ query: z.string() }),
    run: async ({ query }) =>
      Promise.resolve(
        all
          .filter(({ title }) => title.toLowerCase().includes(query.toLowerCase()))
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
    inputs: [inputOf('ticket', 'Ticket', TICKETS)],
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
    inputs: [inputOf('page', 'Page', PAGES)],
    tools: [searchIn('Searches the pages.', PAGES)],
    actions: [],
  }),
];
