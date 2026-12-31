/** Hands out a fixed number of slots, first come, first served. */
export type Scheduler = {
  /** Takes a slot if one is free. */
  readonly tryTake: () => boolean;
  /** Joins the queue. Resolves once a slot is the job's. */
  readonly wait: (jobId: string) => Promise<void>;
  /** Gives a slot back, straight to the first job in the queue if there is one. */
  readonly release: () => void;
  /** The ids of the jobs that wait for a slot, first in line first. */
  readonly queue: () => readonly string[];
};

export const createScheduler = (slots: number): Scheduler => {
  let free = slots;
  const waiting: { readonly jobId: string; readonly start: () => void }[] = [];

  return {
    tryTake: () => {
      if (free === 0) return false;
      free -= 1;
      return true;
    },
    wait: (jobId) =>
      new Promise((start) => {
        waiting.push({ jobId, start });
      }),
    release: () => {
      const next = waiting.shift();
      if (next) next.start();
      else free += 1;
    },
    queue: () => waiting.map(({ jobId }) => jobId),
  };
};
