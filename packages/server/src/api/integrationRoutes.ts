import { must } from '@leo/core/assert';
import type { IntegrationChange } from '@leo/core/integrationApi';
import { z } from 'zod';

import type { Routes } from '../http/httpServer';
import { sendJson } from '../http/reply';
import { readJson, Refusal } from '../http/request';
import type { Registry } from '../integrations/registry';

export type IntegrationOptions = { readonly integrations: Registry };

const CHANGE: z.ZodType<IntegrationChange> = z
  .strictObject({
    isEnabled: z.boolean().exactOptional(),
    config: z.record(z.string(), z.string().max(1000)).exactOptional(),
  })
  .refine((change) => Object.keys(change).length > 0, 'Expected `isEnabled` or `config`');

/** What Leo connects to. */
export const integrationRoutes = ({ integrations }: IntegrationOptions): Routes => {
  const find = (id = '') => integrations.list().find((each) => each.id === id);
  return {
    '/api/integrations': ({ response }) => {
      sendJson(response, 200, integrations.list());
    },
    'PATCH /api/integrations/:id': async ({ request, response, params }) => {
      const before = find(params['id']);
      if (before === undefined) throw new Refusal(404, 'There is no such integration.');
      const { id } = before;
      const problem = await integrations.change(id, await readJson(request, CHANGE));
      if (problem === null) sendJson(response, 200, must(find(id), `"${id}" is gone`));
      else sendJson(response, problem.fields === undefined ? 409 : 400, problem);
    },
  };
};
