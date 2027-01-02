import type { FoundInput, InputType } from '@leo/integrations-sdk/defineIntegration';
import { z } from 'zod';

import { ownerOf } from './config';
import { fieldsOf, gh, view } from './gh';
import { repositoryIn } from './reference';

/** shortcut: looks through the owner's last 200 repositories. Ask GitHub to search beyond that. */
const LOOKED_THROUGH = '200';

const REPOSITORY = z.object({ nameWithOwner: z.string(), url: z.string() });
const FACTS = z.object({
  description: z.string(),
  visibility: z.string(),
  defaultBranchRef: z.object({ name: z.string() }),
  primaryLanguage: z.object({ name: z.string() }).nullable(),
});

const foundOf = ({ nameWithOwner, url }: z.output<typeof REPOSITORY>): FoundInput => ({
  ref: nameWithOwner,
  title: nameWithOwner,
  url,
});

/** A few facts. The README is left out, because every agent has it in the clone. */
const snapshot: InputType['snapshot'] = async ({ ref }, context) => {
  const facts = await view(context, FACTS, ['repo', 'view', ref]);
  if (facts === null) return '';
  const { description, visibility, defaultBranchRef, primaryLanguage } = facts;
  const kind = `${visibility.charAt(0)}${visibility.slice(1).toLowerCase()} repository`;
  const language = primaryLanguage === null ? '' : `, mostly ${primaryLanguage.name}`;
  return [
    `${kind}${language}. Its default branch is \`${defaultBranchRef.name}\`.`,
    description,
  ].join('\n\n');
};

export const repository: InputType = {
  id: 'repository',
  name: 'Repository',
  resolve: async (ref, context) => {
    const name = repositoryIn(ref, ownerOf(context));
    const found = name === null ? null : await view(context, REPOSITORY, ['repo', 'view', name]);
    return found && foundOf(found);
  },
  search: async (query, context) => {
    const owner = ownerOf(context);
    const all = await gh(context, [
      'repo',
      'list',
      ...(owner === undefined ? [] : [owner]),
      ...['--no-archived', '--limit', LOOKED_THROUGH],
      ...fieldsOf(REPOSITORY),
    ]);
    const words = query.trim().toLowerCase();
    return z
      .array(REPOSITORY)
      .parse(JSON.parse(all))
      .filter(({ nameWithOwner }) => nameWithOwner.toLowerCase().includes(words))
      .map(foundOf);
  },
  snapshot,
  gitSource: async (ref, context) => {
    const found = await view(context, REPOSITORY, ['repo', 'view', ref]);
    if (found === null) throw new Error(`There is no repository "${ref}"`);
    const { token } = context.config;
    return {
      url: found.url,
      credentialHelper: '!gh auth git-credential',
      ...(typeof token === 'string' && { env: { GH_TOKEN: token } }),
    };
  },
};
