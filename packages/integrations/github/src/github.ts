import { defineIntegration } from '@leo/integrations-sdk/defineIntegration';

import { comment } from './comment';
import { CONFIG } from './config';
import { gh } from './gh';
import { pullRequest } from './pullRequest';
import { readFile } from './readFile';
import { repository } from './repository';

/** GitHub, through its own command line tool, which the owner is signed in to. */
export const github = defineIntegration({
  id: 'github',
  name: 'GitHub',
  configSchema: CONFIG,
  inputs: [repository, pullRequest],
  tools: [readFile],
  actions: [comment],
  check: async (context) => {
    await gh(context, ['api', 'user', '--jq', '.login']);
  },
});
