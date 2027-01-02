import { expect, it } from 'vitest';

import { openDatabase } from './database';
import { createIntegrationSettings } from './integrationSettings';

it('keeps what the owner set for each integration', () => {
  const settings = createIntegrationSettings(openDatabase(':memory:'));
  expect(settings.get('linear')).toEqual({ isEnabled: false, config: {} });

  settings.set('linear', { isEnabled: true, config: { apiKey: 'lin_1' } });
  settings.set('notion', { isEnabled: false, config: { token: 'ntn_1' } });
  expect(settings.get('linear')).toEqual({ isEnabled: true, config: { apiKey: 'lin_1' } });

  settings.set('linear', { isEnabled: false, config: { apiKey: 'lin_2' } });
  expect(settings.get('linear')).toEqual({ isEnabled: false, config: { apiKey: 'lin_2' } });
  expect(settings.get('notion')).toEqual({ isEnabled: false, config: { token: 'ntn_1' } });
});
