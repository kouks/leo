import { expect, it } from 'vitest';

import { referenceOf } from './referenceOf';

it.each([
  ['LIN-482', 'CSV export', 'LIN-482'],
  ['acme/web#12', 'CSV export', 'acme/web#12'],
  ['acme/web', 'acme/web', undefined],
  ['aaaaaaaa-0000-4000-8000-000000000000', 'House style', undefined],
  ['3f2a1b0c9d8e', 'Checkout', undefined],
])('has of %s what people know it by', (ref, title, reference) => {
  expect(referenceOf({ ref, title })).toBe(reference);
});
