import { expect, it } from 'vitest';

import { itemOf } from './askFixture';
import { CONTROLS } from './controlsFixture';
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
