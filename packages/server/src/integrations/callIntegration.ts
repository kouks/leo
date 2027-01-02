import type { Integration, IntegrationContext } from '@leo/core/integration';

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
const cleaned = (error: unknown, about: About): Error => {
  const message = error instanceof Error ? error.message : String(error);
  return new Error(secretsIn(about).reduce((text, each) => text.replaceAll(each, '•••'), message));
};

/** Every call into an integration goes through here. What it throws has no secrets in it. */
export const callIntegration = async <T>({ work, ...about }: Call<T>): Promise<T> => {
  try {
    return await work(about.context);
  } catch (error) {
    throw cleaned(error, about);
  }
};
