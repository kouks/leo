import type { ActionContext } from '@leo/integrations-sdk/defineIntegration';
import { onTestFinished, vi } from 'vitest';

type Sent = { readonly query: string; readonly variables: Readonly<Record<string, unknown>> };

/**
 * Answers in Linear's place: each call gets the next answer, which is the `data` of a GraphQL
 * response, or a whole `Response`. Returns what Linear was asked.
 */
export const standInLinear = (...answers: readonly (object | Response)[]) => {
  const left = [...answers];
  const calls: (Sent & { readonly url: string; readonly key: string | null })[] = [];
  vi.stubGlobal('fetch', (url: string, { headers, body }: RequestInit) => {
    const sent = JSON.parse(typeof body === 'string' ? body : '') as Sent;
    calls.push({ ...sent, url, key: new Headers(headers).get('authorization') });
    const answer = left.shift();
    if (answer === undefined) return Promise.reject(new Error('Not expected'));
    return Promise.resolve(answer instanceof Response ? answer : Response.json({ data: answer }));
  });
  onTestFinished(() => {
    vi.unstubAllGlobals();
  });
  return calls;
};

export const CONTEXT: ActionContext = {
  config: { apiKey: 'lin_api_1' },
  signal: new AbortController().signal,
  key: '5b8f0000-0000-4000-8000-000000000001',
  say: () => Promise.resolve(),
};
export const WITH_TEAM: ActionContext = {
  ...CONTEXT,
  config: { ...CONTEXT.config, team: 'lin' },
};

/** As the API answers, with more in it than Leo reads. */
export const TICKET = {
  __typename: 'Issue',
  identifier: 'LIN-482',
  title: 'Export rows as CSV',
  url: 'https://linear.app/acme/issue/LIN-482/export-rows-as-csv',
  description: 'People want **CSV**.\n\n- All columns',
  priorityLabel: 'High',
  state: { name: 'In Progress' },
  labels: { nodes: [{ name: 'export' }, { name: 'web' }] },
  assignee: { name: 'Ada Lovelace' },
  project: { name: 'Exports' },
  comments: {
    pageInfo: { hasNextPage: false },
    nodes: [
      {
        body: 'Semicolons, please.',
        createdAt: '2026-12-30T10:00:00.000Z',
        user: null,
        externalUser: { name: 'Grace' },
        botActor: null,
      },
      {
        body: 'Which separator?',
        createdAt: '2026-12-29T09:00:00.000Z',
        user: { name: 'Ada Lovelace' },
        externalUser: null,
        botActor: null,
      },
    ],
  },
};
