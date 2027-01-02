import type { SavedView } from '@leo/core/api';

import { patch, post, remove } from './api';
import type { Cell } from './cell';
import type { LeoState } from './leoState';

type Words = Omit<SavedView, 'id'>;

/** What the owner does to their views. The store has the change before the answer is out. */
export type ViewActions = {
  /** Returns the new view, or null if Leo did not save it. */
  readonly create: (view: Words) => Promise<SavedView | null>;
  /** Returns whether Leo did it. */
  readonly change: (id: string, changes: Partial<Words>) => Promise<boolean>;
  readonly remove: (id: string) => Promise<boolean>;
};

export const createViewActions = (state: Cell<LeoState>): ViewActions => {
  const update = (next: (views: readonly SavedView[]) => readonly SavedView[]): void => {
    state.set({ ...state.get(), views: next(state.get().views ?? []) });
  };
  return {
    create: async (view) => {
      const { value } = await post<SavedView>('/api/views', view);
      if (value !== null) update((views) => [...views, value]);
      return value;
    },
    change: async (id, changes) => {
      const { value } = await patch<SavedView>(`/api/views/${id}`, changes);
      if (value !== null) update((views) => views.map((each) => (each.id === id ? value : each)));
      return value !== null;
    },
    remove: async (id) => {
      const { error } = await remove(`/api/views/${id}`);
      // One that another browser has deleted is as good as deleted now.
      const isGone = error === null || error === 'missing';
      if (isGone) update((views) => views.filter((each) => each.id !== id));
      return isGone;
    },
  };
};
