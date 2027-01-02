import { expect, it } from 'vitest';

import { itemOf } from './askFixture';
import { CONTROLS } from './controlsFixture';
import { LINEAR } from './integrationsFixture';
import { detailOf, messageOf } from './leoFixture';
import { applyMessage, EMPTY } from './leoState';

it('brings what a job asks, and takes it away again', () => {
  const before = { ...EMPTY, details: { '14': detailOf() } };
  const asked = applyMessage(before, messageOf({ seq: 20 }, { item: itemOf() }));
  expect(asked.details['14']).toMatchObject({ item: itemOf() });
  const answered = applyMessage(asked, messageOf({ seq: 21 }));
  expect(answered.details['14']).toMatchObject({ item: null });
});

it('follows what the owner can do to a job', () => {
  const before = { ...EMPTY, details: { '14': detailOf() } };
  const paused = applyMessage(before, messageOf({ seq: 20 }, { controls: CONTROLS.paused }));
  expect(paused.details['14']).toMatchObject({ controls: CONTROLS.paused });
});

it('follows what the owner said that no agent has read', () => {
  const before = { ...EMPTY, details: { '14': detailOf() } };
  const said = applyMessage(before, messageOf({ seq: 20 }, { unread: [20] }));
  expect(said.details['14']).toMatchObject({ unread: [20] });
  const read = applyMessage(said, messageOf({ seq: 21 }));
  expect(read.details['14']).toMatchObject({ unread: [] });
});

it('has the integrations as the last message does', () => {
  const told = applyMessage(EMPTY, { type: 'integrations', integrations: [LINEAR] });
  expect(told.integrations).toEqual([LINEAR]);
  expect(applyMessage(told, { type: 'integrations', integrations: [] }).integrations).toEqual([]);
});

it('keeps the last news of the plan', () => {
  const plan = { used: 0.5, resetsAt: '2026-01-05T14:10:00.000Z', isReached: false };
  const told = applyMessage(EMPTY, messageOf({ seq: 20 }, { plan }));
  expect(applyMessage(told, messageOf({ seq: 21 })).plan).toEqual(plan);
});
