import { defineAction } from '@leo/integrations-sdk/defineIntegration';
import { z } from 'zod';

import { ownerOf } from './config';
import { gh } from './gh';
import { issueIn } from './reference';

export const comment = defineAction({
  id: 'comment',
  name: 'Comment',
  description: 'Comments on a pull request or an issue on GitHub.',
  inputSchema: z.strictObject({
    on: z.string().describe('For example acme/web#12, or its address'),
    body: z.string().min(1).describe('In Markdown'),
  }),
  outcomes: ['ok'],
  run: async ({ on, body }, context) => {
    const found = issueIn(on, ownerOf(context));
    if (found === null) throw new Error(`"${on}" is neither a pull request nor an issue`);
    const comments = `repos/${found.repository}/issues/${found.number}/comments`;
    // GitHub shows nothing of it. It tells whether an earlier try got through.
    const mark = `<!-- leo:${context.key} -->`;
    const all = ['--paginate', '--jq', '.[].body'];
    const before = await gh(context, ['api', `${comments}?per_page=100`, ...all]);
    if (before.includes(mark)) return 'ok';
    const sent = JSON.stringify({ body: `${body}\n\n${mark}` });
    await gh(context, ['api', comments, '--method', 'POST', '--silent', '--input', '-'], sent);
    return 'ok';
  },
});
