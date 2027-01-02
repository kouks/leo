import { describe, expect, it } from 'vitest';

import { ACTIVE, ALL, BUILT_IN, type View } from './view';
import { changesOf, fromQuery, isSameView, toQuery, withChanges } from './viewQuery';

const OWN: View = {
  filters: {
    needs: ['you'],
    status: ['failed', 'done'],
    template: ['implement-feature'],
    step: ['build', 'review'],
    source: ['task'],
    repository: ['acme/web', 'R&D, old=1'],
    rounds: ['limit'],
    started: ['7d'],
    changed: ['today'],
    usage: ['1m'],
  },
  group: 'status',
  order: 'name',
  finished: 'all',
  isWaitingOnTop: true,
  columns: ['usage', 'started'],
};

describe('a view in an address', () => {
  it.each<[string, View]>([
    ['with everything', OWN],
    ['without filters', { ...OWN, filters: {} }],
    ['without columns', { ...OWN, columns: [] }],
    ['with one filter', { ...ALL, filters: { status: ['failed'] } }],
    ['with one setting', { ...ALL, group: 'none' }],
    ...BUILT_IN.map(({ name, view }): [string, View] => [name, view]),
  ])('comes back the same: %s', (_, view) => {
    expect(fromQuery(toQuery(view))).toEqual(view);
  });

  it('says no more than it has to', () => {
    expect(toQuery({ ...ALL, filters: { status: ['failed', 'done'] } })).toBe(
      'status=failed&status=done',
    );
  });

  it('is only the name of one of Leo’s own, whatever the order of its values', () => {
    expect(BUILT_IN.map(({ view }) => toQuery(view))).toEqual([
      'view=active',
      'view=needs-you',
      'view=finished',
      'view=all',
    ]);
    const filters = { status: ['paused', 'running', 'waiting'], step: [] };
    expect(toQuery({ ...ACTIVE, filters })).toBe('view=active');
  });

  it.each([
    '',
    'colour=red',
    'view=mine',
    'status=lost',
    'group=&order=size',
    'view=active&top=up',
  ])('is Active when “%s” says nothing', (query) => {
    expect(fromQuery(query)).toEqual(ACTIVE);
  });

  it('keeps what it knows and drops the rest', () => {
    const query = 'status=lost&status=done&status=done&colour=red&group=size&columns=size&top=yes';
    expect(fromQuery(query)).toEqual({
      ...ALL,
      filters: { status: ['done'] },
      isWaitingOnTop: true,
    });
  });
});

describe('the changes to a view', () => {
  it('are what it has not from the other', () => {
    const changed: View = { ...ACTIVE, filters: { step: ['spec'] }, isWaitingOnTop: false };
    const changes = changesOf(changed, ACTIVE);
    expect(changes.toString()).toBe('status=&step=spec&top=no');
    expect(withChanges(ACTIVE, changes)).toEqual(changed);
  });

  it('can take a filter away', () => {
    const changed = { ...OWN, filters: {} };
    expect(withChanges(OWN, changesOf(changed, OWN))).toEqual(changed);
  });

  it('are none to the same view', () => {
    expect(isSameView(OWN, { ...OWN, columns: ['started', 'usage'] })).toBe(true);
    expect(isSameView(OWN, { ...OWN, columns: ['started'] })).toBe(false);
  });
});
