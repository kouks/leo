import { useState } from 'react';

import { useAllJobs, useSavedViews, useTemplates } from '@/data/useLeo';
import { asksOf } from '@/jobs/jobRows';
import { useNow } from '@/jobs/useNow';
import { useViewSaving } from '@/jobs/useViewSaving';
import { openViewAt } from '@/jobs/viewAddress';
import { filtersOf, tabsOf } from '@/jobs/viewControls';
import { groupsOf, jobsOf } from '@/jobs/viewJobs';
import { tableOf } from '@/jobs/viewTables';

import type { JobsProps } from './Jobs';

export const useJobs = ({ query }: JobsProps) => {
  const templates = useTemplates();
  const jobs = useAllJobs();
  const own = useSavedViews();
  const now = useNow();
  const open = openViewAt(query, own ?? []);
  const { handleCreate, handleSave, handleRename, handleDelete } = useViewSaving(open);
  /** The tables that the owner has opened to their end, in the view they did it in. */
  const [whole, setWhole] = useState<{ readonly id: string; readonly tables: readonly string[] }>({
    id: open.id,
    tables: [],
  });
  if (templates === null || jobs === null || own === null) return { screen: null };

  const known = { templates, now };
  const shown = { open, own, jobs, known };
  const tables = whole.id === open.id ? whole.tables : [];
  const options = {
    view: open.view,
    known,
    whole: tables,
    onWhole: (id: string) => {
      setWhole({ id: open.id, tables: [...tables, id] });
    },
  };
  return {
    screen: {
      tabs: {
        ...tabsOf(shown),
        onCreate: handleCreate,
        onRename: handleRename,
        onDelete: handleDelete,
      },
      filters: { ...filtersOf(shown), onCreate: handleCreate, onSave: handleSave },
      asks: open.view.isWaitingOnTop ? asksOf(jobsOf(open.view, jobs, known), known) : [],
      tables: groupsOf(open.view, jobs, known).map((group) => tableOf(group, options)),
    },
  };
};
