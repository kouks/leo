import { askService } from '@leo/integrations-sdk/askService';
import { secret } from '@leo/integrations-sdk/configFields';
import type { IntegrationContext } from '@leo/integrations-sdk/defineIntegration';
import { z } from 'zod';

export const CONFIG = z.strictObject({ token: secret('API token') });

const PROBLEM = z.object({ object: z.literal('error'), code: z.string(), message: z.string() });

const WORDS: Readonly<Record<string, string>> = {
  unauthorized: 'Notion does not accept the API token',
  // It does not say which of the two.
  object_not_found: 'Notion has no such page, or the page is not shared with the connection',
};

/** Every call to Notion goes through here. With a body it is a `POST`. */
export const ask = async <T>(
  context: IntegrationContext,
  { path, answer, body }: { path: string; answer: z.ZodType<T>; body?: object },
): Promise<T> => {
  const reply = await askService(context, {
    service: 'Notion',
    url: `https://api.notion.com/v1/${path}`,
    headers: {
      authorization: `Bearer ${CONFIG.parse(context.config).token}`,
      'notion-version': '2026-12-01',
    },
    ...(body !== undefined && { body }),
  });
  const problem = PROBLEM.safeParse(reply.body).data;
  if (problem !== undefined) {
    throw new Error(WORDS[problem.code] ?? `Notion: ${problem.message}`);
  }
  if (reply.status !== 200) throw new Error(`Notion failed to answer (${reply.status})`);
  return answer.parse(reply.body);
};
