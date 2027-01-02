import { useViewActions } from '@/data/useLeo';
import { navigate, replace } from '@/navigation';
import { href } from '@/routes';
import { showToast } from '@/ui/toasts';

import { addressOf, type OpenView } from './viewAddress';
import { toQuery } from './viewQuery';

/** Keeps the view on screen, and goes to where that leaves the owner. */
export const useViewSaving = ({ id, view }: OpenView) => {
  const { create, change, remove } = useViewActions();
  return {
    handleCreate: async (name: string) => {
      const made = await create({ name, query: toQuery(view) });
      if (made === null) showToast({ text: 'The view was not saved.' });
      else navigate(addressOf({ id: made.id, saved: view }));
    },
    handleSave: async () => {
      if (await change(id, { query: toQuery(view) })) replace(addressOf({ id, saved: view }));
      else showToast({ text: 'The view was not saved.' });
    },
    handleRename: async (name: string) => {
      if (!(await change(id, { name }))) showToast({ text: 'The view was not renamed.' });
    },
    handleDelete: async () => {
      if (await remove(id)) replace(href('jobs'));
      else showToast({ text: 'The view was not deleted.' });
    },
  };
};
