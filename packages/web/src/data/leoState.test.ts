import { expect, it } from 'vitest';

import { itemOf } from './askFixture';
import { detailOf, messageOf } from './leoFixture';
import { applyMessage, EMPTY } from './leoState';

it('brings what a job asks, and takes it away again', () => {
  const before = { ...EMPTY, details: { '14': detailOf() } };
  const asked = applyMessage(before, messageOf({ seq: 20 }, { item: itemOf() }));
  expect(asked.details['14']).toMatchObject({ item: itemOf() });
  const answered = applyMessage(asked, messageOf({ seq: 21 }));
  expect(answered.details['14']).toMatchObject({ item: null });
});
