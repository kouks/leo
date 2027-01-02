import { defineAction } from '@leo/integrations-sdk/defineIntegration';
import { z } from 'zod';

import { ask } from './ask';
import { COMMENTS_WITH_ID, CREATE_COMMENT, SET_STATUS, TICKET_STATUSES } from './queries';
import { ticketIn } from './ticket';

const TICKET = z.string().describe('For example LIN-482');

export const comment = defineAction({
  id: 'comment',
  name: 'Comment',
  description: 'Comments on a ticket in Linear.',
  inputSchema: z.strictObject({
    ticket: TICKET,
    body: z.string().min(1).describe('In Markdown'),
  }),
  outcomes: ['ok'],
  run: async ({ ticket, body }, context) => {
    const at = ticketIn(ticket, context);
    if (at === null) throw new Error(`"${ticket}" is not the ID of a ticket`);
    const { key: id } = context;
    // An earlier try may have got through.
    const { comments } = await ask(context, COMMENTS_WITH_ID, { id });
    if (comments.nodes.length > 0) return 'ok';
    const input = { id, body, issueId: `${at.team}-${at.number}`.toUpperCase() };
    await ask(context, CREATE_COMMENT, { input });
    return 'ok';
  },
});

export const setStatus = defineAction({
  id: 'set-status',
  name: 'Set status',
  description: 'Moves a ticket in Linear to another status of its team.',
  inputSchema: z.strictObject({
    ticket: TICKET,
    status: z.string().describe('For example In Progress'),
  }),
  outcomes: ['ok'],
  run: async ({ ticket, status }, context) => {
    const at = ticketIn(ticket, context);
    const found = at && (await ask(context, TICKET_STATUSES, at)).issues.nodes[0];
    if (!found) throw new Error(`Linear has no ticket "${ticket}"`);
    const all = found.team.states.nodes;
    const wanted = all.find(({ name }) => name.toLowerCase() === status.trim().toLowerCase());
    if (wanted === undefined) {
      const names = all.map(({ name }) => name).join(', ');
      throw new Error(`Team ${found.team.key} has no status "${status}". It has: ${names}`);
    }
    if (wanted.id !== found.state.id) {
      await ask(context, SET_STATUS, { ticket: found.id, status: wanted.id });
    }
    return 'ok';
  },
});
