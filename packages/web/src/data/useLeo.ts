import { createContext, use, useEffect, useState, useSyncExternalStore } from 'react';

import type { JobSummary } from '@leo/core/api';
import { must } from '@leo/core/assert';

import type { LeoState } from './leoState';
import type { LeoStore } from './leoStore';

export const LeoContext = createContext<LeoStore | null>(null);

const useStore = () => must(use(LeoContext), 'There is no LeoContext around this component');

/** Renders again when what it picks is another object, and for nothing else. */
const useLeo = <T>(pick: (state: LeoState) => T): T => {
  const { get, subscribe } = useStore();
  return useSyncExternalStore(subscribe, () => pick(get()));
};

export const useConnection = () => useLeo(({ connection }) => connection);

/** Null until they are loaded. */
export const useTemplates = () => useLeo(({ templates }) => templates);

/** How many jobs wait for the owner. */
export const useWaitingCount = () =>
  useLeo(({ jobs }) => jobs?.filter(({ waitingOn }) => waitingOn !== null).length ?? 0);

/** Where the owner's Claude plan stands. Null when nobody knows. */
export const usePlan = () => useLeo(({ plan }) => plan);

/** All about one job. Null until it is loaded. */
export const useJobDetail = (id: string) => {
  const { watchJob } = useStore();
  useEffect(() => watchJob(id), [watchJob, id]);
  return useLeo(({ details }) => details[id] ?? null);
};

/** What a job changed up to its last commit. Null until it is loaded. */
export const useJobDiff = (id: string, commit: string | null) => {
  const { openDiff } = useStore();
  useEffect(() => {
    if (commit !== null) openDiff(id);
  }, [openDiff, id, commit]);
  return useLeo(({ diff }) => (diff?.jobId === id ? diff.changes : null));
};

/** What a run of a step changed, by the `seq` of the line that ended it. Null until it is loaded. */
export const useRunDiff = (jobId: string, seq: number | null) => {
  const { openRunDiff } = useStore();
  const diff = useLeo(({ runDiffs }) => (seq === null ? null : (runDiffs[seq] ?? null)));
  useEffect(() => {
    if (seq !== null && diff === null) openRunDiff(jobId, seq);
  }, [openRunDiff, jobId, seq, diff]);
  return diff;
};

/** Every job, those that are not finished first. Null until they are loaded. */
export const useAllJobs = (): readonly JobSummary[] | null => {
  const jobs = useLeo((state) => state.jobs);
  const finished = useLeo((state) => state.finished);
  if (jobs === null || finished === null) return null;
  // The two are loaded apart, so a job that finishes meanwhile can be in both for a moment.
  return [...jobs.filter(({ id }) => !finished.some((job) => job.id === id)), ...finished];
};

/** The views that the owner saved. Null until they are loaded. */
export const useSavedViews = () => useLeo(({ views }) => views);

/** Saves, changes and deletes them. */
export const useViewActions = () => useStore().views;

/** What Leo can connect to. Null until it is loaded. */
export const useIntegrations = () => useLeo(({ integrations }) => integrations);

/** Switches one on or off, or sets it up. */
export const useIntegrationChange = () => useStore().changeIntegration;

/** Starts a job, and finds what it can be given. */
export const useNewJobActions = () => useStore().newJob;

/** How many jobs one that starts now would wait behind. It asks again when a job moves. */
export const useQueue = (): number => {
  const { ahead } = useNewJobActions();
  const jobs = useLeo((state) => state.jobs);
  const [count, setCount] = useState(0);
  useEffect(() => {
    let isLast = true;
    void ahead().then((next) => {
      if (isLast && next !== null) setCount(next);
    });
    return () => {
      isLast = false;
    };
  }, [ahead, jobs]);
  return count;
};

/** Sends the owner's answer to an open item. */
export const useAnswer = () => useStore().answer;

/** Steers a job. */
export const useControl = () => useStore().control;
