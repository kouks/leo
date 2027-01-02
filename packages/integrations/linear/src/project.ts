import type { InputType, IntegrationContext } from '@leo/integrations-sdk/defineIntegration';

import { ask } from './ask';
import { ONE_PROJECT, type Project, SOME_PROJECTS } from './projectQueries';

/** `3f2a1b0c9d8e`, from `https://linear.app/acme/project/checkout-3f2a1b0c9d8e/overview`. */
const SLUG = /^https:\/\/linear\.app\/[^/]+\/project\/(?:[^/]*-)?([0-9a-f]+)(?:\/.*)?$/;

const findProject = async (text: string, context: IntegrationContext): Promise<Project | null> => {
  const ref = SLUG.exec(text.trim())?.[1] ?? text.trim();
  return (await ask(context, ONE_PROJECT, { ref })).projects.nodes[0] ?? null;
};

const foundOf = ({ slugId, name, url }: Pick<Project, 'slugId' | 'name' | 'url'>) => ({
  ref: slugId,
  title: name,
  url,
});

/** What it is about, and its tickets in the order its owner gave them. */
const textOf = ({ status, description, content, issues }: Project): string => {
  const tickets = issues.nodes
    .toSorted((a, b) => a.sortOrder - b.sortOrder)
    .map(({ identifier, title, state }) => `- ${identifier} ${title} (${state.name})`);
  return [
    `- Status: ${status.name}`,
    description,
    content,
    tickets.length > 0 && `## Tickets\n\n${tickets.join('\n')}`,
    issues.pageInfo.hasNextPage && 'It has more tickets, which are left out.',
  ]
    .filter(Boolean)
    .join('\n\n');
};

export const project: InputType = {
  id: 'project',
  name: 'Project',
  resolve: async (ref, context) => {
    const found = await findProject(ref, context);
    return found && foundOf(found);
  },
  search: async (query, context) =>
    (await ask(context, SOME_PROJECTS, { words: query.trim() })).projects.nodes.map(foundOf),
  snapshot: async ({ ref }, context) => {
    const found = await findProject(ref, context);
    return found === null ? '' : textOf(found);
  },
};
