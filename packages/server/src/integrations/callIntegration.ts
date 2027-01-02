import type { Integration, IntegrationContext } from '@leo/core/integration';

import { Refusal } from '../http/request';
import { fieldsOf } from './configFields';

type Call<T> = {
  readonly integration: Integration;
  readonly context: IntegrationContext;
  readonly work: (context: IntegrationContext) => Promise<T>;
};

type About = Omit<Call<unknown>, 'work'>;

const secretsIn = ({ integration, context: { config } }: About): readonly string[] =>
  fieldsOf(integration, config)
    .filter(({ kind }) => kind === 'secret')
    .map(({ name }) => config[name])
    .filter((value) => typeof value === 'string');

/** An error's words without the integration's secrets. What else it holds is left behind. */
const cleaned = (error: unknown, about: About): Refusal => {
  const { reason } = about.context.signal as { readonly reason: unknown };
  if (reason instanceof Error && reason.name === 'TimeoutError') {
    return new Refusal(409, `${about.integration.name} took too long to answer`);
  }
  const message = error instanceof Error ? error.message : String(error);
  const secrets = secretsIn(about);
  return new Refusal(
    409,
    secrets.reduce((text, each) => text.replaceAll(each, '•••'), message),
  );
};

/** Every call into an integration goes through here. It throws a `Refusal` without secrets. */
export const callIntegration = async <T>({ work, ...about }: Call<T>): Promise<T> => {
  try {
    return await work(about.context);
  } catch (error) {
    throw cleaned(error, about);
  }
};
