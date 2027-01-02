import type { SavedView } from '@leo/core/api';

import { href } from '@/routes';

import { ACTIVE, BUILT_IN, type View } from './view';
import { changesOf, fromQuery, withChanges } from './viewQuery';

/** The view on screen. */
export type OpenView = {
  readonly id: string;
  readonly isBuiltIn: boolean;
  /** As it was saved. */
  readonly saved: View;
  /** With what the owner has changed since. */
  readonly view: View;
};

/** The view at an address. One that no longer is there leads to Active. */
export const openViewAt = (query: string, own: readonly SavedView[]): OpenView => {
  const changes = new URLSearchParams(query);
  const id = changes.get('view');
  const mine = own.find((each) => each.id === id);
  if (mine !== undefined) {
    const saved = fromQuery(mine.query);
    return { id: mine.id, isBuiltIn: false, saved, view: withChanges(saved, changes) };
  }
  const builtIn = BUILT_IN.find((each) => each.id === id);
  return {
    id: builtIn?.id ?? 'active',
    isBuiltIn: true,
    saved: builtIn?.view ?? ACTIVE,
    view: fromQuery(query),
  };
};

/** The address of a view, with its changes if it has any. */
export const addressOf = (
  { id, saved }: Pick<OpenView, 'id' | 'saved'>,
  view: View = saved,
): string => {
  const changes = changesOf(view, saved);
  if (id === 'active' && changes.size === 0) return href('jobs');
  return `${href('jobs')}?${new URLSearchParams([['view', id], ...changes]).toString()}`;
};
