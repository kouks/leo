import type { TemplateSummary } from '@leo/core/api';
import type { EventLog } from '@leo/core/eventLog';
import type { StepLibrary } from '@leo/core/stepLibrary';

import type { Routes } from '../http/httpServer';
import { sendJson } from '../http/reply';
import { readTemplate, templateNames } from '../leo';
import { streamEvents } from './eventStream';
import { createJobBoard } from './jobBoard';
import { detailOf } from './jobDetail';

const templatesWith = ({ resolveStep }: Pick<StepLibrary, 'resolveStep'>) =>
  templateNames().map((file): TemplateSummary => {
    const { name, title, steps } = readTemplate(file);
    return {
      name,
      title,
      steps: Object.entries(steps).map(([key, { use }]) => {
        const { definition } = resolveStep(use);
        return { key, name: definition.name, type: definition.type };
      }),
    };
  });

export type ApiOptions = { readonly log: EventLog; readonly steps: StepLibrary };

/** What the web can ask. The answers' types are in core's `api.ts`. */
export const apiRoutes = ({ log, steps }: ApiOptions): Routes => {
  const board = createJobBoard(log);
  return {
    '/api/health': ({ response }) => {
      sendJson(response, 200, { ok: true });
    },
    '/api/events': (exchange) => {
      streamEvents(exchange, board);
    },
    '/api/templates': ({ response }) => {
      sendJson(response, 200, templatesWith(steps));
    },
    '/api/jobs': ({ response, url }) => {
      const { searchParams: query } = url;
      if (query.get('finished') !== 'true') sendJson(response, 200, board.active());
      else sendJson(response, 200, board.finished(Number(query.get('before') ?? Infinity)));
    },
    '/api/jobs/:id': ({ response, params }) => {
      const events = log.eventsOf(params['id'] ?? '');
      if (events.length === 0) sendJson(response, 404, { error: 'There is no such job.' });
      else sendJson(response, 200, detailOf(events));
    },
  };
};
