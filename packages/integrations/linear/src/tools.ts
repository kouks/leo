import { defineTool } from '@leo/integrations-sdk/defineIntegration';
import { z } from 'zod';

import { ask } from './ask';
import { SEARCH_TICKETS } from './queries';
import { findTicket, textOf } from './ticket';

export const search = defineTool({
  id: 'search',
  name: 'Search',
  description: 'Searches the tickets in Linear by what they say. Gives the ID, title and status.',
  inputSchema: z.strictObject({ query: z.string().min(1) }),
  run: async ({ query }, context) => {
    const { searchIssues } = await ask(context, SEARCH_TICKETS, { term: query });
    return searchIssues.nodes
      .map(({ identifier, title, state }) => `${identifier} ${title} (${state.name})`)
      .join('\n');
  },
});

export const readTicket = defineTool({
  id: 'read-ticket',
  name: 'Read ticket',
  description: 'Reads a ticket in Linear: its description, status, labels and comments.',
  inputSchema: z.strictObject({ ticket: z.string().describe('For example LIN-482') }),
  run: async ({ ticket }, context) => {
    const found = await findTicket(ticket, context);
    if (found === null) throw new Error(`Linear has no ticket "${ticket}"`);
    return `# ${found.identifier} ${found.title}\n\n${textOf(found)}`;
  },
});
