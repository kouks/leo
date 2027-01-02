import { describe, expect, it } from 'vitest';

import { ACTIVE, ALL, BUILT_IN, type View } from './view';
import { addressOf, openViewAt } from './viewAddress';

const OWN = [
  { id: '1', name: 'Sent back', query: 'rounds=2' },
  { id: '2', name: 'Done', query: 'view=finished' },
];
const SENT_BACK: View = { ...ALL, filters: { rounds: ['2'] } };

describe('the address', () => {
  it('is the bare page for Active, and a name or an id for the others', () => {
    expect(BUILT_IN.map(({ id, view }) => addressOf({ id, saved: view }))).toEqual([
      '/',
      '/?view=needs-you',
      '/?view=finished',
      '/?view=all',
    ]);
    expect(addressOf({ id: '1', saved: SENT_BACK })).toBe('/?view=1');
  });

  it('has only what the owner changed besides', () => {
    const active = { id: 'active', saved: ACTIVE };
    expect(addressOf(active, { ...ACTIVE, group: 'status' })).toBe('/?view=active&group=status');
    const mine = { id: '1', saved: SENT_BACK };
    expect(addressOf(mine, { ...SENT_BACK, filters: {} })).toBe('/?view=1&rounds=');
  });
});

describe('the view at an address', () => {
  it.each([
    ['', 'active', ACTIVE],
    ['?view=all', 'all', ALL],
    ['?view=1', '1', SENT_BACK],
    ['?view=2', '2', BUILT_IN[2].view],
    ['?view=gone', 'active', ACTIVE],
  ])('%s is %s', (query, id, saved) => {
    const open = openViewAt(query, OWN);
    expect(open).toMatchObject({ id, saved, isBuiltIn: !['1', '2'].includes(id) });
    expect(open.view).toEqual(open.saved);
  });

  it.each([
    ['active', ACTIVE, true],
    ['1', SENT_BACK, false],
  ])('has the changes to %s', (id, saved, isBuiltIn) => {
    const view: View = { ...saved, filters: { step: ['build'] }, order: 'name' };
    const address = addressOf({ id, saved }, view);
    expect(openViewAt(new URL(address, 'http://leo').search, OWN)).toEqual({
      ...{ id, saved, view, isBuiltIn },
    });
  });

  it('can be without a name', () => {
    expect(openViewAt('?status=failed', OWN)).toEqual({
      id: 'active',
      isBuiltIn: true,
      saved: ACTIVE,
      view: { ...ALL, filters: { status: ['failed'] } },
    });
  });
});
