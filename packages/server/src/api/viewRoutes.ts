import type { SavedView } from '@leo/core/api';
import type { SavedViews } from '@leo/core/savedViews';
import { z } from 'zod';

import type { Exchange, Routes } from '../http/httpServer';
import { sendJson } from '../http/reply';
import { readJson, Refusal } from '../http/request';

export type ViewOptions = { readonly views: SavedViews };

type Words = Omit<SavedView, 'id'>;

const NAME = z.string().trim().min(1).max(40);
const QUERY = z.string().max(2000);

const NEW_VIEW: z.ZodType<Words> = z.strictObject({ name: NAME, query: QUERY });

const CHANGES: z.ZodType<Partial<Words>> = z
  .strictObject({ name: NAME.exactOptional(), query: QUERY.exactOptional() })
  .refine((changes) => Object.keys(changes).length > 0, 'Expected a name or a query');

const idOf = ({ params }: Exchange): string => params['id'] ?? '';

const noView = () => new Refusal(404, 'There is no such view.');

/** The owner's views of their jobs. */
export const viewRoutes = ({ views }: ViewOptions): Routes => ({
  '/api/views': ({ response }) => {
    sendJson(response, 200, views.list());
  },
  'POST /api/views': async ({ request, response }) => {
    sendJson(response, 201, views.add(await readJson(request, NEW_VIEW)));
  },
  'PATCH /api/views/:id': async (exchange) => {
    const view = views.change(idOf(exchange), await readJson(exchange.request, CHANGES));
    if (view === null) throw noView();
    sendJson(exchange.response, 200, view);
  },
  'DELETE /api/views/:id': (exchange) => {
    if (!views.remove(idOf(exchange))) throw noView();
    exchange.response.writeHead(204).end();
  },
});
