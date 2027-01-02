import { openDatabase } from '@leo/core/database';
import type { Integration } from '@leo/core/integration';
import type { IntegrationChange } from '@leo/core/integrationApi';
import { createIntegrationSettings } from '@leo/core/integrationSettings';
import { validateTemplate } from '@leo/core/validateTemplate';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';

import { FAKE_INTEGRATIONS } from '../fake/fakeIntegrations';
import { openLeo, readTemplate } from '../leo';
import { INTEGRATIONS } from './builtIn';
import { createRegistry } from './registry';

const open = (integrations: readonly Integration[] = FAKE_INTEGRATIONS) =>
  openLeo(':memory:', { integrations });

const KEY = { config: { apiKey: 'lin_1' } };

const linearOf = ({ integrations }: ReturnType<typeof open>) =>
  integrations.list().find(({ id }) => id === 'linear');

it('lists what each integration provides, off and empty at first', () => {
  const leo = open();
  expect(leo.integrations.list().map(({ id }) => id)).toEqual(['github', 'linear', 'notion']);
  expect(linearOf(leo)).toEqual({
    id: 'linear',
    name: 'Linear',
    isEnabled: false,
    isConfigured: false,
    inputs: ['Ticket'],
    tools: ['Search'],
    actions: ['Comment'],
    fields: [
      {
        name: 'apiKey',
        label: 'API key',
        kind: 'secret',
        choices: [],
        isRequired: true,
        isStored: false,
        value: null,
      },
      {
        name: 'team',
        label: 'Default team',
        kind: 'text',
        choices: [],
        isRequired: false,
        isStored: false,
        value: null,
      },
    ],
  });
});

it('keeps settings, and lists everything but the secrets', async () => {
  const leo = open();
  const config = { apiKey: ' lin_1 ', team: 'LEO' };
  expect(await leo.integrations.change('linear', { config })).toBeNull();
  expect(linearOf(leo)).toMatchObject({
    isConfigured: true,
    isEnabled: false,
    fields: [
      { name: 'apiKey', isStored: true, value: null },
      { name: 'team', isStored: true, value: 'LEO' },
    ],
  });
  expect(JSON.stringify(leo.integrations.list())).not.toContain('lin_1');
});

it('keeps the fields that are not sent, and clears the ones that are empty', async () => {
  const leo = open();
  await leo.integrations.change('linear', { config: { apiKey: 'lin_1', team: 'LEO' } });
  expect(await leo.integrations.change('linear', { config: { team: '' } })).toBeNull();
  expect(linearOf(leo)?.fields.map(({ isStored }) => isStored)).toEqual([true, false]);
});

it('keeps nothing of a config that does not fit, and says what is wrong with each field', async () => {
  const leo = open();
  await leo.integrations.change('linear', KEY);
  const config = { apiKey: '', team: 'LEO', colour: 'red' };
  expect(await leo.integrations.change('linear', { config, isEnabled: true })).toEqual({
    error: 'Check the settings',
    fields: { apiKey: 'Fill this in', colour: 'Unrecognized key: "colour"' },
  });
  expect(linearOf(leo)?.fields.map(({ isStored }) => isStored)).toEqual([true, false]);
  expect(linearOf(leo)?.isEnabled).toBe(false);
});

it('switches on only what is set up, and keeps the settings of what is off', async () => {
  const leo = open();
  const { change } = leo.integrations;
  expect(await change('linear', { isEnabled: true })).toEqual({
    error: 'Linear is not set up yet',
  });
  expect(linearOf(leo)?.isEnabled).toBe(false);
  await change('linear', { ...KEY, isEnabled: true });
  expect(linearOf(leo)?.isEnabled).toBe(true);
  await change('linear', { config: { team: 'LEO' } });
  expect(linearOf(leo)?.isEnabled).toBe(true);
  await change('linear', { isEnabled: false });
  expect(linearOf(leo)).toMatchObject({ isEnabled: false, isConfigured: true });
});

it('is off once an update of Leo asks for more than the owner set', async () => {
  const settings = createIntegrationSettings(openDatabase(':memory:'));
  settings.set('linear', { isEnabled: true, config: { team: 'LEO' } });
  const registry = createRegistry(FAKE_INTEGRATIONS, settings);
  expect(registry.list()[1]).toMatchObject({ id: 'linear', isEnabled: false });
  expect(registry.inputTypes()['linear.ticket']?.isOn).toBe(false);
  expect(await registry.change('linear', { isEnabled: false })).toBeNull();
  expect(settings.get('linear')).toEqual({ isEnabled: false, config: { team: 'LEO' } });
});

it('needs no settings for an integration that can do without', async () => {
  const leo = open();
  expect(await leo.integrations.change('github', { isEnabled: true })).toBeNull();
  expect(leo.integrations.list()[0]).toMatchObject({ isEnabled: true, isConfigured: true });
});

describe('the check', () => {
  const check = vi.fn<NonNullable<Integration['check']>>(() => Promise.resolve());
  const change = async (...changes: readonly IntegrationChange[]) => {
    const leo = open(FAKE_INTEGRATIONS.map((each) => ({ ...each, check })));
    const problems = [];
    for (const each of changes) problems.push(await leo.integrations.change('linear', each));
    return { leo, problems };
  };
  beforeEach(() => {
    check.mockClear();
  });

  it('tries new settings, and the old ones when the owner switches it on', async () => {
    await change(KEY);
    expect(check).toHaveBeenCalledOnce();
    expect(check.mock.lastCall?.[0].config).toEqual({ apiKey: 'lin_1' });
    await change(KEY, { isEnabled: true });
    expect(check).toHaveBeenCalledTimes(3);
  });

  it('has nothing to try when it is switched off, or stays as it was', async () => {
    await change({ ...KEY, isEnabled: true }, KEY, { isEnabled: true }, { isEnabled: false });
    expect(check).toHaveBeenCalledOnce();
  });

  it('keeps what does not work from being saved, and its secrets out of the reason', async () => {
    check.mockRejectedValueOnce(new Error('401 for lin_1, says Linear'));
    const { leo, problems } = await change(KEY);
    expect(problems).toEqual([{ error: '401 for •••, says Linear' }]);
    expect(linearOf(leo)?.isConfigured).toBe(false);
  });
});

it('offers the choices of a setting', () => {
  const configSchema = z.strictObject({ host: z.enum(['com', 'eu']).meta({ title: 'Host' }) });
  const leo = open(FAKE_INTEGRATIONS.slice(0, 1).map((github) => ({ ...github, configSchema })));
  expect(leo.integrations.list()[0]?.fields).toMatchObject([
    { label: 'Host', kind: 'choice', choices: ['com', 'eu'] },
  ]);
});

it('tells the validation of templates which inputs there are', async () => {
  const leo = open();
  const problems = () =>
    validateTemplate(readTemplate('implement-feature'), {
      resolveStep: leo.steps.resolveStep,
      inputTypes: leo.integrations.inputTypes(),
    }).map(({ field, message }) => `${field}: ${message}`);
  await leo.integrations.change('github', { isEnabled: true });
  // Nothing says that Notion is off: a job can do without its pages.
  expect(problems()).toEqual(['inputs.ticket.type: Linear is switched off']);
  await leo.integrations.change('linear', { ...KEY, isEnabled: true });
  expect(problems()).toEqual([]);
});

it('has the owner type the ID of a ticket or a pull request, and pick the rest', () => {
  const leo = open(INTEGRATIONS);
  const typed = Object.entries(leo.integrations.inputTypes()).flatMap(([id, { isTyped }]) =>
    isTyped === true ? [id] : [],
  );
  expect(typed.toSorted()).toEqual(['github.pull-request', 'linear.ticket']);
});
