import { z } from 'zod';

/** A query of Linear's GraphQL API, with the schema of its answer. */
export type Query<T> = { readonly text: string; readonly answer: z.ZodType<T> };

export const query = <T>(text: string, answer: z.ZodType<T>): Query<T> => ({ text, answer });

export const listOf = <T>(node: z.ZodType<T>) => z.object({ nodes: z.array(node) });
export const pageOf = <T>(node: z.ZodType<T>) =>
  listOf(node).extend({ pageInfo: z.object({ hasNextPage: z.boolean() }) });
export const NAMED = z.object({ name: z.string() });
const DONE = z.object({ success: z.literal(true) });

/** The teams with a key. There is an answer for every key that Linear accepts. */
export const TEAMS = query(
  'query ($key: String!) { teams(filter: { key: { eqIgnoreCase: $key } }) { nodes { key } } }',
  z.object({ teams: listOf(z.object({ key: z.string() })) }),
);

/** Takes the variables `team` and `number`. Linear moves old tickets to an archive by itself. */
const oneTicket = (fields: string) => `query ($team: String!, $number: Float!) {
  issues(
    first: 1
    includeArchived: true
    filter: { team: { key: { eqIgnoreCase: $team } }, number: { eq: $number } }
  ) { nodes { ${fields} } }
}`;

const COMMENT = z.object({
  body: z.string(),
  createdAt: z.string(),
  user: NAMED.nullable(),
  externalUser: NAMED.nullable(),
  botActor: z.object({ name: z.string().nullable() }).nullable(),
});
const TICKET = z.object({
  identifier: z.string(),
  title: z.string(),
  url: z.string(),
  description: z.string().nullable(),
  priorityLabel: z.string(),
  state: NAMED,
  labels: listOf(NAMED),
  assignee: NAMED.nullable(),
  project: NAMED.nullable(),
  comments: pageOf(COMMENT),
});
export type Ticket = z.output<typeof TICKET>;

export const ONE_TICKET = query(
  oneTicket(`
    identifier title url description priorityLabel state { name } labels { nodes { name } }
    assignee { name } project { name }
    comments(first: 100) {
      pageInfo { hasNextPage }
      nodes { body createdAt user { name } externalUser { name } botActor { name } }
    }`),
  z.object({ issues: listOf(TICKET) }),
);

const STATUS = z.object({ id: z.string(), name: z.string() });

export const TICKET_STATUSES = query(
  oneTicket('id state { id } team { key states { nodes { id name } } }'),
  z.object({
    issues: listOf(
      z.object({
        id: z.string(),
        state: z.object({ id: z.string() }),
        team: z.object({ key: z.string(), states: listOf(STATUS) }),
      }),
    ),
  }),
);

/** The last ones that somebody changed come first. */
export const SOME_TICKETS = query(
  `query ($filter: IssueFilter!) {
    issues(first: 20, orderBy: updatedAt, filter: $filter) { nodes { identifier title url } }
  }`,
  z.object({ issues: listOf(TICKET.pick({ identifier: true, title: true, url: true })) }),
);

/** By what they mean, and not only by their words. Linear allows 30 of these a minute. */
export const SEARCH_TICKETS = query(
  `query ($term: String!) {
    searchIssues(first: 20, term: $term) { nodes { identifier title state { name } } }
  }`,
  z.object({ searchIssues: listOf(TICKET.pick({ identifier: true, title: true, state: true })) }),
);

export const COMMENTS_WITH_ID = query(
  `query ($id: ID!) {
    comments(first: 1, includeArchived: true, filter: { id: { eq: $id } }) { nodes { id } }
  }`,
  z.object({ comments: listOf(z.object({ id: z.string() })) }),
);

export const CREATE_COMMENT = query(
  'mutation ($input: CommentCreateInput!) { commentCreate(input: $input) { success } }',
  z.object({ commentCreate: DONE }),
);

export const SET_STATUS = query(
  `mutation ($ticket: String!, $status: String!) {
    issueUpdate(id: $ticket, input: { stateId: $status }) { success }
  }`,
  z.object({ issueUpdate: DONE }),
);
