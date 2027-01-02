import { z } from 'zod';

import { listOf, NAMED, pageOf, query } from './queries';

const PROJECT = z.object({
  slugId: z.string(),
  name: z.string(),
  url: z.string(),
  description: z.string(),
  content: z.string().nullable(),
  status: NAMED,
  issues: pageOf(
    z.object({
      identifier: z.string(),
      title: z.string(),
      sortOrder: z.number(),
      state: NAMED,
    }),
  ),
});
export type Project = z.output<typeof PROJECT>;

export const ONE_PROJECT = query(
  `query ($ref: String!) {
    projects(first: 1, filter: { or: [{ slugId: { eq: $ref } }, { name: { eqIgnoreCase: $ref } }] }) {
      nodes {
        slugId name url description content status { name }
        issues(first: 250) {
          pageInfo { hasNextPage }
          nodes { identifier title sortOrder state { name } }
        }
      }
    }
  }`,
  z.object({ projects: listOf(PROJECT) }),
);

export const SOME_PROJECTS = query(
  `query ($words: String!) {
    projects(first: 20, orderBy: updatedAt, filter: { name: { containsIgnoreCase: $words } }) {
      nodes { slugId name url }
    }
  }`,
  z.object({ projects: listOf(PROJECT.pick({ slugId: true, name: true, url: true })) }),
);
