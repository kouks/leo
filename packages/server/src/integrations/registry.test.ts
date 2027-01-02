import { openDatabase } from '@leo/core/database';
import type { Integration } from '@leo/core/integration';
import { createIntegrationSettings } from '@leo/core/integrationSettings';
import { validateTemplate } from '@leo/core/validateTemplate';
import { expect, it } from 'vitest';
import { z } from 'zod';

import { FAKE_INTEGRATIONS } from '../fake/fakeIntegrations';
import { openLeo, readTemplate } from '../leo';
import { createRegistry } from './registry';

const open = (integrations: readonly Integration[] = FAKE_INTEGRATIONS) =>
  openLeo(':memory:', { integrations });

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

it('keeps settings, and lists everything but the secrets', () => {
  const leo = open();
  expect(leo.integrations.configure('linear', { apiKey: ' lin_1 ', team: 'LEO' })).toBeNull();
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

it('keeps the fields that are not sent, and clears the ones that are empty', () => {
  const leo = open();
  leo.integrations.configure('linear', { apiKey: 'lin_1', team: 'LEO' });
  expect(leo.integrations.configure('linear', { team: '' })).toBeNull();
  expect(linearOf(leo)?.fields.map(({ isStored }) => isStored)).toEqual([true, false]);
});

it('keeps nothing of a config that does not fit, and says what is wrong with each field', () => {
  const leo = open();
  leo.integrations.configure('linear', { apiKey: 'lin_1' });
  const problems = leo.integrations.configure('linear', { apiKey: '', team: 'LEO', colour: 'red' });
  expect(problems).toEqual({
    apiKey: 'Fill this in',
    colour: 'Unrecognized key: "colour"',
  });
  expect(linearOf(leo)?.fields.map(({ isStored }) => isStored)).toEqual([true, false]);
});

it('switches on only what is set up, and keeps the settings of what is off', () => {
  const leo = open();
  expect(leo.integrations.turn('linear', true)).toBe('Linear is not set up yet');
  expect(linearOf(leo)?.isEnabled).toBe(false);
  leo.integrations.configure('linear', { apiKey: 'lin_1' });
  expect(leo.integrations.turn('linear', true)).toBeNull();
  expect(linearOf(leo)?.isEnabled).toBe(true);
  leo.integrations.configure('linear', { team: 'LEO' });
  expect(linearOf(leo)?.isEnabled).toBe(true);
  leo.integrations.turn('linear', false);
  expect(linearOf(leo)).toMatchObject({ isEnabled: false, isConfigured: true });
});

it('is off once an update of Leo asks for more than the owner set', () => {
  const settings = createIntegrationSettings(openDatabase(':memory:'));
  settings.set('linear', { isEnabled: true, config: { team: 'LEO' } });
  const registry = createRegistry(FAKE_INTEGRATIONS, settings);
  expect(registry.list()[1]).toMatchObject({ id: 'linear', isEnabled: false });
  expect(registry.inputTypes()['linear.ticket']?.isOn).toBe(false);
  expect(registry.turn('linear', false)).toBeNull();
});

it('needs no settings for an integration that can do without', () => {
  const leo = open();
  expect(leo.integrations.turn('github', true)).toBeNull();
  expect(leo.integrations.list()[0]).toMatchObject({ isEnabled: true, isConfigured: true });
});

it('offers the choices of a setting', () => {
  const configSchema = z.strictObject({ host: z.enum(['com', 'eu']).meta({ title: 'Host' }) });
  const leo = open(FAKE_INTEGRATIONS.slice(0, 1).map((github) => ({ ...github, configSchema })));
  expect(leo.integrations.list()[0]?.fields).toMatchObject([
    { label: 'Host', kind: 'choice', choices: ['com', 'eu'] },
  ]);
});

it('tells the validation of templates which inputs there are', () => {
  const leo = open();
  const problems = () =>
    validateTemplate(readTemplate('implement-feature'), {
      resolveStep: leo.steps.resolveStep,
      inputTypes: leo.integrations.inputTypes(),
    }).map(({ field, message }) => `${field}: ${message}`);
  leo.integrations.turn('github', true);
  // Nothing says that Notion is off: a job can do without its pages.
  expect(problems()).toEqual(['inputs.ticket.type: Linear is switched off']);
  leo.integrations.configure('linear', { apiKey: 'lin_1' });
  leo.integrations.turn('linear', true);
  expect(problems()).toEqual([]);
});
