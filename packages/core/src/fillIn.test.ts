import { expect, it } from 'vitest';

import { fillIn } from './fillIn';

const PLACES = {
  inputs: { ticket: { ref: 'LIN-482', title: 'CSV {{ job.branch }}' }, docs: [{ ref: 'page-1' }] },
  job: { branch: 'leo/1-csv', rounds: 3, isDraft: true, commit: null },
};

it.each([
  ['{{ inputs.ticket.ref }}', 'LIN-482'],
  ['{{inputs.docs.0.ref}}', 'page-1'],
  ['{{ job.rounds }}', 3],
  ['{{ job.isDraft }}', true],
  ['On {{ job.branch }}, round {{ job.rounds }}', 'On leo/1-csv, round 3'],
  ['{{ inputs.ticket.title }}', 'CSV {{ job.branch }}'],
  ['About {{ inputs.ticket.title }}', 'About CSV {{ job.branch }}'],
  ['$& {{ job.rounds }} { } {{ }}', '$& 3 { } {{ }}'],
  [7, 7],
  [null, null],
])('makes of %j', (given, filled) => {
  expect(fillIn(given, PLACES)).toEqual(filled);
});

it('goes as deep as the parameters do', () => {
  const given = { to: ['{{ inputs.ticket.ref }}', 1], about: { branch: '{{ job.branch }}' } };
  expect(fillIn(given, PLACES)).toEqual({ to: ['LIN-482', 1], about: { branch: 'leo/1-csv' } });
});

it.each([
  'inputs.page.ref',
  'inputs.ticket',
  'inputs.ticket.ref.length',
  'job.commit',
  'job.constructor.name',
  'inputs.docs.1.ref',
])('throws for {{ %s }}', (path) => {
  expect(() => fillIn(`At {{ ${path} }}`, PLACES)).toThrow(`There is no value for {{ ${path} }}`);
});
