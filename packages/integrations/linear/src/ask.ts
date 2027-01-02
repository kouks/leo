import { askService } from '@leo/integrations-sdk/askService';
import type { IntegrationContext } from '@leo/integrations-sdk/defineIntegration';
import { z } from 'zod';

import { configOf } from './config';
import type { Query } from './queries';

const ERROR = z.object({
  message: z.string(),
  extensions: z
    .object({ code: z.string().optional(), userPresentableMessage: z.string().optional() })
    .optional(),
});
const ANSWER = z.object({ data: z.unknown().optional(), errors: z.array(ERROR).optional() });

const problemOf = ({ message, extensions = {} }: z.output<typeof ERROR>): string =>
  extensions.code === 'AUTHENTICATION_ERROR'
    ? 'Linear does not accept the API key'
    : `Linear: ${extensions.userPresentableMessage ?? message}`;

/** Every call to Linear goes through here. */
export const ask = async <T>(
  context: IntegrationContext,
  { text, answer }: Query<T>,
  variables: object,
): Promise<T> => {
  const { status, body } = await askService(context, {
    service: 'Linear',
    url: 'https://api.linear.app/graphql',
    headers: { authorization: configOf(context).apiKey },
    body: { query: text, variables },
  });
  const { success, data } = ANSWER.safeParse(body);
  if (!success) throw new Error(`Linear failed to answer (${status})`);
  const [error] = data.errors ?? [];
  if (error !== undefined) throw new Error(problemOf(error));
  return answer.parse(data.data);
};
