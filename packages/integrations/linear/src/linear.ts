import { defineIntegration } from '@leo/integrations-sdk/defineIntegration';

import { comment, setStatus } from './actions';
import { ask } from './ask';
import { CONFIG, configOf } from './config';
import { project } from './project';
import { TEAMS } from './queries';
import { ticket } from './ticket';
import { readTicket, search } from './tools';

/** Linear, through its GraphQL API. */
export const linear = defineIntegration({
  id: 'linear',
  name: 'Linear',
  configSchema: CONFIG,
  inputs: [ticket, project],
  tools: [search, readTicket],
  actions: [comment, setStatus],
  check: async (context) => {
    const { team } = configOf(context);
    const { teams } = await ask(context, TEAMS, { key: team ?? '' });
    if (team !== undefined && teams.nodes.length === 0) {
      throw new Error(`Linear has no team with the key "${team}", such as the LIN of LIN-482`);
    }
  },
});
