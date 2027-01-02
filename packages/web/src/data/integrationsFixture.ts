import type { ConfigField, IntegrationSummary } from '@leo/core/integrationApi';

/** What Leo can connect to, for stories and tests. */

const fieldOf = (name: string, label: string, more: Partial<ConfigField> = {}): ConfigField => ({
  ...{ name, label, kind: 'text', choices: [] },
  ...{ isRequired: false, isStored: false, value: null },
  ...more,
});

const STORED = { isStored: true } as const;
const SECRET = { kind: 'secret' } as const;

export const LINEAR: IntegrationSummary = {
  ...{ id: 'linear', name: 'Linear', isEnabled: true, isConfigured: true },
  inputs: ['Ticket', 'Project'],
  tools: ['Search', 'Read ticket'],
  actions: ['Comment', 'Set status'],
  fields: [
    fieldOf('apiKey', 'API key', { ...SECRET, ...STORED, isRequired: true }),
    fieldOf('team', 'Default team', { ...STORED, value: 'LIN' }),
  ],
};

export const GITHUB: IntegrationSummary = {
  ...{ id: 'github', name: 'GitHub', isEnabled: true, isConfigured: true },
  inputs: ['Repository', 'Pull request'],
  tools: ['Read file'],
  actions: ['Comment'],
  fields: [
    fieldOf('owner', 'Default organization', { ...STORED, value: 'acme' }),
    fieldOf('token', 'Token', { ...SECRET, ...STORED }),
  ],
};

/** Nobody has set it up. */
export const NOTION: IntegrationSummary = {
  ...{ id: 'notion', name: 'Notion', isEnabled: false, isConfigured: false },
  inputs: ['Page'],
  tools: ['Search', 'Read page'],
  actions: [],
  fields: [fieldOf('token', 'API token', { ...SECRET, isRequired: true })],
};

export const INTEGRATIONS = [GITHUB, LINEAR, NOTION];
