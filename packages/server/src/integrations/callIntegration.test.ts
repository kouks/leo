import { secret } from '@leo/integrations-sdk/configFields';
import { defineIntegration } from '@leo/integrations-sdk/defineIntegration';
import { expect, it } from 'vitest';
import { z } from 'zod';

import { callIntegration } from './callIntegration';

const integration = defineIntegration({
  id: 'wiki',
  name: 'Wiki',
  configSchema: z.strictObject({ token: secret('Token') }),
  inputs: [],
  tools: [],
  actions: [],
});

const fail = (signal: AbortSignal, error: Error) =>
  callIntegration({
    integration,
    context: { config: { token: 'tok_1' }, signal },
    work: () => Promise.reject(error),
  });

it('says what went wrong, without the secrets', async () => {
  const { signal } = new AbortController();
  await expect(fail(signal, new Error('401 for tok_1'))).rejects.toMatchObject({
    status: 409,
    message: '401 for •••',
  });
});

it('says when it was given up on, whatever the integration made of that', async () => {
  const signal = AbortSignal.timeout(1);
  await new Promise((resolve) => {
    signal.addEventListener('abort', resolve);
  });
  await expect(fail(signal, new Error('The operation was aborted'))).rejects.toMatchObject({
    status: 409,
    message: 'Wiki took too long to answer',
  });
});
