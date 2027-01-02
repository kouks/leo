import type { InputType } from '@leo/integrations-sdk/defineIntegration';
import { z } from 'zod';

import { ownerOf } from './config';
import { fieldsOf, gh, view } from './gh';
import { type IssueReference, issueIn } from './reference';

const MAX_FOUND = '20';

const ABOUT = z.object({ title: z.string(), url: z.string() });
const FOUND = ABOUT.extend({
  number: z.number(),
  repository: z.object({ nameWithOwner: z.string() }),
});
const CONTENT = z.object({
  state: z.string(),
  author: z.object({ login: z.string() }),
  baseRefName: z.string(),
  headRefName: z.string(),
  body: z.string(),
  files: z.array(z.object({ path: z.string(), additions: z.number(), deletions: z.number() })),
});

/** What `gh pr view` takes to find it. */
const placeOf = ({ repository, number }: IssueReference) => [
  'pr',
  'view',
  number,
  '--repo',
  repository,
];

const snapshot: InputType['snapshot'] = async ({ ref }, context) => {
  const at = issueIn(ref);
  const content = at && (await view(context, CONTENT, placeOf(at)));
  if (content === null) return '';
  const { state, author, baseRefName, headRefName, body, files } = content;
  const kind = state.charAt(0) + state.slice(1).toLowerCase();
  const changed = files.map(
    ({ path, additions, deletions }) => `- \`${path}\` (+${additions} −${deletions})`,
  );
  return [
    `${kind}, by ${author.login}, from \`${headRefName}\` into \`${baseRefName}\`.`,
    body.trim(),
    `## Changed files\n\n${changed.join('\n')}`,
  ].join('\n\n');
};

export const pullRequest: InputType = {
  id: 'pull-request',
  name: 'Pull request',
  isTyped: true,
  resolve: async (ref, context) => {
    if (/^#?\d+$/.test(ref.trim())) {
      throw new Error(
        `Say which repository it is in, as in acme/web#${ref.trim().replace('#', '')}`,
      );
    }
    const at = issueIn(ref, ownerOf(context));
    const found = at && (await view(context, ABOUT, placeOf(at)));
    return found && { ...found, ref: `${at.repository}#${at.number}` };
  },
  search: async (query, context) => {
    const owner = ownerOf(context);
    const whose = owner === undefined ? ['--involves', '@me'] : ['--owner', owner];
    const shown = ['--state', 'open', '--limit', MAX_FOUND, ...fieldsOf(FOUND)];
    // After `--`, so that no word of the query is an option.
    const all = await gh(context, ['search', 'prs', ...whose, ...shown, '--', query]);
    return z
      .array(FOUND)
      .parse(JSON.parse(all))
      .map(({ number, repository: { nameWithOwner }, title, url }) => ({
        ref: `${nameWithOwner}#${number}`,
        title,
        url,
      }));
  },
  snapshot,
};
