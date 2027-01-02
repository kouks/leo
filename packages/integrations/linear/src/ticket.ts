import type { InputType, IntegrationContext } from '@leo/integrations-sdk/defineIntegration';

import { ask } from './ask';
import { configOf } from './config';
import { ONE_TICKET, SOME_TICKETS, type Ticket } from './queries';

/** The team and the number in `LIN-482`, in a ticket's address, or in `482` of a default team. */
export const ticketIn = (text: string, context: IntegrationContext) => {
  const [, key, number] =
    /^(?:https:\/\/linear\.app\/[^/]+\/issue\/)?(?:([a-z]\w*)-)?(\d{1,9})(?:\/.*)?$/i.exec(
      text.trim(),
    ) ?? [];
  const team = key ?? configOf(context).team;
  return number === undefined || team === undefined ? null : { team, number: Number(number) };
};

export const findTicket = async (
  text: string,
  context: IntegrationContext,
): Promise<Ticket | null> => {
  const at = ticketIn(text, context);
  return at && ((await ask(context, ONE_TICKET, at)).issues.nodes[0] ?? null);
};

type Comment = Ticket['comments']['nodes'][number];

const commentText = ({ body, createdAt, user, externalUser, botActor }: Comment): string => {
  const author = user?.name ?? externalUser?.name ?? botActor?.name ?? 'Somebody';
  return `### ${author}, ${createdAt.slice(0, 10)}\n\n${body}`;
};

/** All of a ticket but its title, in Markdown. */
export const textOf = (ticket: Ticket): string => {
  const { state, priorityLabel, labels, assignee, project, description, comments } = ticket;
  const names = labels.nodes.map(({ name }) => name).join(', ');
  const facts = [
    `- Status: ${state.name}`,
    `- Priority: ${priorityLabel}`,
    names !== '' && `- Labels: ${names}`,
    assignee && `- Assignee: ${assignee.name}`,
    project && `- Project: ${project.name}`,
  ];
  const told = comments.nodes.toSorted((a, b) => a.createdAt.localeCompare(b.createdAt));
  return [
    facts.filter(Boolean).join('\n'),
    description,
    told.length > 0 && '## Comments',
    comments.pageInfo.hasNextPage && 'Older comments are left out.',
    ...told.map(commentText),
  ]
    .filter(Boolean)
    .join('\n\n');
};

const foundOf = ({ identifier, title, url }: Pick<Ticket, 'identifier' | 'title' | 'url'>) => ({
  ref: identifier,
  title,
  url,
});

export const ticket: InputType = {
  id: 'ticket',
  name: 'Ticket',
  isTyped: true,
  resolve: async (ref, context) => {
    const found = await findTicket(ref, context);
    return found && foundOf(found);
  },
  search: async (query, context) => {
    const { team } = configOf(context);
    const words = query.split(/\s+/).filter(Boolean);
    const filter = {
      ...(team !== undefined && { team: { key: { eqIgnoreCase: team } } }),
      ...(words.length > 0 && {
        and: words.map((word) => ({ title: { containsIgnoreCaseAndAccent: word } })),
      }),
    };
    return (await ask(context, SOME_TICKETS, { filter })).issues.nodes.map(foundOf);
  },
  snapshot: async ({ ref }, context) => {
    const found = await findTicket(ref, context);
    return found === null ? '' : textOf(found);
  },
};
