import { secret, text } from '@leo/integrations-sdk/configFields';
import type { IntegrationContext } from '@leo/integrations-sdk/defineIntegration';
import { z } from 'zod';

export const CONFIG = z.strictObject({
  apiKey: secret('API key'),
  // By its key: the `LIN` of LIN-482.
  team: text('Default team').exactOptional(),
});

export const configOf = ({ config }: IntegrationContext) => CONFIG.parse(config);
