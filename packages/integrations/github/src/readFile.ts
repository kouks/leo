import { defineTool } from '@leo/integrations-sdk/defineIntegration';
import { z } from 'zod';

import { ownerOf } from './config';
import { gh } from './gh';
import { repositoryIn } from './reference';

export const readFile = defineTool({
  id: 'read-file',
  name: 'Read file',
  description:
    "Reads one file of a repository on GitHub. Use it for other repositories than the job's own, which you have as a clone.",
  inputSchema: z.strictObject({
    repository: z.string().describe('For example acme/web'),
    path: z.string().describe('From the root of the repository: src/app.ts'),
    ref: z
      .string()
      .optional()
      .describe('A branch, a tag or a commit. The default branch without it'),
  }),
  run: async ({ repository, path, ref }, context) => {
    const name = repositoryIn(repository, ownerOf(context));
    if (name === null) throw new Error(`"${repository}" is not the name of a repository`);
    const parts = path.split('/').filter((part) => !['', '.'].includes(part));
    // It would lead to the rest of GitHub's API.
    if (parts.includes('..')) throw new Error(`"${path}" is not a file of a repository`);
    const file = parts.map(encodeURIComponent).join('/');
    const at = ref === undefined ? '' : `?ref=${encodeURIComponent(ref)}`;
    const raw = 'Accept: application/vnd.github.raw+json';
    return gh(context, ['api', `repos/${name}/contents/${file}${at}`, '--header', raw]);
  },
});
