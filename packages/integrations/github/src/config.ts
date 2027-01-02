import { secret, text } from '@leo/integrations-sdk/configFields';
import type { IntegrationContext } from '@leo/integrations-sdk/defineIntegration';
import { z } from 'zod';

export const CONFIG = z.strictObject({
  owner: text('Default organization').exactOptional(),
  // Without one, `gh` uses the owner's own login.
  token: secret('Token').exactOptional(),
});

/** The organization whose repositories the owner means when they name none. */
export const ownerOf = ({ config }: IntegrationContext): string | undefined =>
  CONFIG.parse(config).owner;
