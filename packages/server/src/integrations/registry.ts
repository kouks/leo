import { isDeepStrictEqual } from 'node:util';

import type { Problem } from '@leo/core/problem';
import type { InputType, Integration, IntegrationContext } from '@leo/core/integration';
import type { IntegrationChange, IntegrationSummary } from '@leo/core/integrationApi';
import type { IntegrationSetting, IntegrationSettings } from '@leo/core/integrationSettings';
import type { KnownInputTypes } from '@leo/core/validateTemplate';

import { Refusal } from '../http/request';
import { callIntegration } from './callIntegration';
import { fieldsOf, readConfig } from './configFields';

/** An integration that is on, and the way to call it. */
export type OpenIntegration = {
  readonly integration: Integration;
  /** Throws a `Refusal` with what went wrong, and no secrets. */
  readonly call: <T>(
    work: (context: IntegrationContext) => Promise<T>,
    signal?: AbortSignal,
  ) => Promise<T>;
};

/** Each type of input, by its id. */
type InputTypes = Readonly<Record<string, KnownInputTypes[string] & Omit<InputType, 'id'>>>;

/** The integrations that Leo comes with, and what the owner set for each. */
export type Registry = {
  /** For the web: it has no secrets in it. */
  readonly list: () => readonly IntegrationSummary[];
  /** For the validation of templates, and for the form of a new job. */
  readonly inputTypes: () => InputTypes;
  /** Throws a `Refusal` if there is none by that id, or if it is off. */
  readonly open: (id: string) => OpenIntegration;
  /** Returns what is wrong with the change, or null once it is kept. */
  readonly change: (id: string, change: IntegrationChange) => Promise<Problem | null>;
  /** Calls back after each change, and returns the way to stop. */
  readonly subscribe: (listener: () => void) => () => void;
};

/** How long an outside service may take to answer. */
export const CALL_MS = 10_000;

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

const inputTypesOf = (all: readonly Known[]): InputTypes =>
  Object.fromEntries(
    all.flatMap(({ integration, setting }) =>
      integration.inputs.map(({ id, ...type }) => [
        id,
        { ...type, integration: integration.name, isOn: isOn(integration, setting) },
      ]),
    ),
  );

/** What the change makes of the setting, or what is wrong with it. */
const nextSetting = (
  integration: Integration,
  setting: IntegrationSetting,
  { isEnabled = setting.isEnabled, config: sent = {} }: IntegrationChange,
): IntegrationSetting | Problem => {
  const read = readConfig(integration, setting.config, sent);
  if ('config' in read) return { isEnabled, config: read.config };
  // Something that was never set up can be switched off, and sending nothing is no mistake.
  if (Object.keys(sent).length > 0) return { error: 'Check the settings', fields: read.problems };
  return isEnabled ? { error: `${integration.name} is not set up yet` } : { ...setting, isEnabled };
};

/** Why the integration won't work as it is set from now on. Null if it will, or nothing is new. */
const checkProblem = async (
  integration: Integration,
  before: IntegrationSetting,
  after: IntegrationSetting,
): Promise<string | null> => {
  const { check } = integration;
  const isNew = !isDeepStrictEqual(before.config, after.config);
  const isTurnedOn = after.isEnabled && !before.isEnabled;
  if (check === undefined || !(isNew || isTurnedOn)) return null;
  const context = { config: after.config, signal: AbortSignal.timeout(CALL_MS) };
  try {
    await callIntegration({ integration, context, work: check });
    return null;
  } catch (error) {
    return (error as Error).message;
  }
};

const openKnown = ({ integration, setting }: Known): OpenIntegration => {
  if (!isOn(integration, setting)) throw new Refusal(409, `${integration.name} is switched off`);
  return {
    integration,
    call: (work, signal = AbortSignal.timeout(CALL_MS)) =>
      callIntegration({ integration, context: { config: setting.config, signal }, work }),
  };
};

export const createRegistry = (
  integrations: readonly Integration[],
  settings: IntegrationSettings,
): Registry => {
  const listeners = new Set<() => void>();
  const all = (): readonly Known[] =>
    integrations.map((integration) => ({ integration, setting: settings.get(integration.id) }));
  const find = (id: string): Known => {
    const known = all().find(({ integration }) => integration.id === id);
    if (known === undefined) throw new Refusal(404, `There is no integration "${id}"`);
    return known;
  };

  return {
    list: () => all().map(({ integration, setting }) => summaryOf(integration, setting)),
    inputTypes: () => inputTypesOf(all()),
    open: (id) => openKnown(find(id)),
    change: async (id, change) => {
      const { integration, setting } = find(id);
      const next = nextSetting(integration, setting, change);
      if ('error' in next) return next;
      const problem = await checkProblem(integration, setting, next);
      if (problem !== null) return { error: problem };
      settings.set(id, next);
      for (const listener of listeners) listener();
      return null;
    },
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
};
