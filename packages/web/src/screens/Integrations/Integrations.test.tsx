import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';

import type { IntegrationChange } from '@leo/core/integrationApi';

import { INTEGRATIONS, LINEAR, NOTION } from '@/data/integrationsFixture';
import { stubLeo } from '@/data/leoServerFixture';
import { createLeoStore } from '@/data/leoStore';
import { LeoContext } from '@/data/useLeo';

import { Integrations } from './Integrations';

afterEach(() => {
  vi.unstubAllGlobals();
});

/** Lets every answer arrive. */
const settle = () => new Promise((resolve) => setTimeout(resolve));

/** The screen on a Leo that gives this answer to every change of an integration. */
const open = async (answer: unknown, status = 200) => {
  const leo = stubLeo({ '/api/integrations': INTEGRATIONS });
  const changes: IntegrationChange[] = [];
  const store = createLeoStore();
  render(
    <LeoContext value={store}>
      <Integrations />
    </LeoContext>,
  );
  const disconnect = store.connect();
  await act(async () => {
    leo.open();
    await settle();
  });
  vi.stubGlobal('fetch', (_: string, { body }: RequestInit) => {
    changes.push(JSON.parse(body as string) as IntegrationChange);
    return Promise.resolve(Response.json(answer, { status }));
  });
  return { changes, disconnect };
};

const row = (name: string) => within(screen.getByRole('region', { name }));
const toggle = (name: string) => row(name).getByRole<HTMLInputElement>('switch', { name });
const configure = (name: string) => row(name).getByRole('button', { name: 'Configure' });
const press = (element: HTMLElement) =>
  act(async () => {
    fireEvent.click(element);
    await settle();
  });

it('shows what each integration provides, and which ones are on', async () => {
  const { disconnect } = await open(null);
  const listed = (name: string) =>
    row(name)
      .getAllByRole('list')
      .map((list) => [list.ariaLabel, [...list.children].map(({ textContent }) => textContent)]);
  expect(listed('Linear')).toEqual([
    ['Inputs', ['Ticket', 'Project']],
    ['Tools', ['Search', 'Read ticket']],
    ['Actions', ['Comment', 'Set status']],
  ]);
  expect(listed('Notion').map(([label]) => label)).toEqual(['Inputs', 'Tools']);
  expect(['GitHub', 'Linear', 'Notion'].map((name) => toggle(name).checked)).toEqual([
    true,
    true,
    false,
  ]);
  disconnect();
});

it('switches one off, as Leo answers', async () => {
  const { changes, disconnect } = await open({ ...LINEAR, isEnabled: false });
  fireEvent.click(toggle('Linear'));
  // Leo has yet to answer, so this one does nothing.
  await press(toggle('Linear'));
  expect(changes).toEqual([{ isEnabled: false }]);
  expect(toggle('Linear').checked).toBe(false);
  expect(row('Linear').getByText('Ticket').className).toContain('faint');
  expect(row('GitHub').getByText('Repository').className).not.toContain('faint');
  disconnect();
});

it('says beside it why Leo can’t switch one on', async () => {
  const { disconnect } = await open({ error: 'Notion is not set up yet' }, 409);
  await press(toggle('Notion'));
  expect(toggle('Notion').checked).toBe(false);
  row('Notion').getByText('Notion is not set up yet');
  disconnect();
});

it('has the settings of one at a time, and the others out of reach', async () => {
  const { disconnect } = await open(null);
  const opened = () =>
    ['GitHub', 'Linear', 'Notion'].filter((name) => configure(name).ariaExpanded === 'true');
  const reachable = () =>
    screen
      .getAllByRole('form', { hidden: true })
      .filter((form) => form.closest('[inert]') === null);
  expect([opened(), reachable()]).toEqual([[], []]);
  await press(configure('Linear'));
  await press(configure('Notion'));
  expect(opened()).toEqual(['Notion']);
  expect(reachable().map(({ ariaLabel }) => ariaLabel)).toEqual(['Notion settings']);
  await press(configure('Notion'));
  expect(opened()).toEqual([]);
  disconnect();
});

it('puts the settings away once they are saved, and goes back to where they came from', async () => {
  const { changes, disconnect } = await open({ ...NOTION, isConfigured: true });
  await press(configure('Notion'));
  const token = row('Notion').getByLabelText('API token');
  fireEvent.change(token, { target: { value: 'ntn_1' } });
  await press(row('Notion').getByRole('button', { name: 'Save' }));
  expect(changes).toEqual([{ config: { token: 'ntn_1' } }]);
  expect(configure('Notion').ariaExpanded).toBe('false');
  expect(document.activeElement).toBe(configure('Notion'));
  disconnect();
});
