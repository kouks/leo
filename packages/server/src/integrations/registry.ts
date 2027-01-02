import { must } from '@leo/core/assert';
import type { Integration } from '@leo/core/integration';
import type { IntegrationSummary } from '@leo/core/integrationApi';
import type { IntegrationSetting, IntegrationSettings } from '@leo/core/integrationSettings';
import type { KnownInputTypes } from '@leo/core/validateTemplate';

import { fieldsOf, type FieldProblems, readConfig } from './configFields';

/** The integrations that Leo comes with, and what the owner set for each. */
export type Registry = {
  /** For the web: it has no secrets in it. */
  readonly list: () => readonly IntegrationSummary[];
  /** For the validation of templates. */
  readonly inputTypes: () => KnownInputTypes;
  /** Keeps what was sent, if the whole config is right then. Returns what is wrong, or null. */
  readonly configure: (id: string, sent: Readonly<Record<string, string>>) => FieldProblems | null;
  /** Returns why it can't be switched on, or null. */
  readonly turn: (id: string, isEnabled: boolean) => string | null;
};

const namesOf = (all: readonly { readonly name: string }[]) => all.map(({ name }) => name);

const isConfigured = ({ configSchema }: Integration, { config }: IntegrationSetting) =>
  configSchema.safeParse(config).success;

/** An update of Leo may ask for more than the owner set. Then it is off until they do. */
const isOn = (integration: Integration, setting: IntegrationSetting) =>
  setting.isEnabled && isConfigured(integration, setting);

const summaryOf = (integration: Integration, setting: IntegrationSetting): IntegrationSummary => ({
  id: integration.id,
  name: integration.name,
  isEnabled: isOn(integration, setting),
  isConfigured: isConfigured(integration, setting),
  inputs: namesOf(integration.inputs),
  tools: namesOf(integration.tools),
  actions: namesOf(integration.actions),
  fields: fieldsOf(integration, setting.config),
});

type Known = { readonly integration: Integration; readonly setting: IntegrationSetting };

const inputTypesOf = (all: readonly Known[]): KnownInputTypes =>
  Object.fromEntries(
    all.flatMap(({ integration, setting }) =>
      integration.inputs.map(({ id }) => [
        id,
        { integration: integration.name, isOn: isOn(integration, setting) },
      ]),
    ),
  );

export const createRegistry = (
  integrations: readonly Integration[],
  settings: IntegrationSettings,
): Registry => {
  const all = (): readonly Known[] =>
    integrations.map((integration) => ({ integration, setting: settings.get(integration.id) }));
  const find = (id: string): Known =>
    must(
      all().find(({ integration }) => integration.id === id),
      `There is no integration "${id}"`,
    );

  return {
    list: () => all().map(({ integration, setting }) => summaryOf(integration, setting)),
    inputTypes: () => inputTypesOf(all()),
    configure: (id, sent) => {
      const { integration, setting } = find(id);
      const read = readConfig(integration, setting.config, sent);
      if ('problems' in read) return read.problems;
      settings.set(id, { ...setting, config: read.config });
      return null;
    },
    turn: (id, isEnabled) => {
      const { integration, setting } = find(id);
      if (isEnabled && !isConfigured(integration, setting)) {
        return `${integration.name} is not set up yet`;
      }
      settings.set(id, { ...setting, isEnabled });
      return null;
    },
  };
};
