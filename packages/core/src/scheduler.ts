/** Hands out a fixed number of slots, first come, first served. */
export type Scheduler = {
  /** Takes a slot if one is free. */
  readonly tryTake: () => boolean;
  /** Joins the queue. Resolves once a slot is the job's. Leaves and rejects if the signal aborts. */
  readonly wait: (jobId: string, signal: AbortSignal) => Promise<void>;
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
    wait: (jobId, signal) =>
      new Promise((start, reject) => {
        const place = { jobId, start };
        waiting.push(place);
        const leave = () => {
          const index = waiting.indexOf(place);
          // It may have got its slot by now, which whoever has it gives back.
          if (index === -1) return;
          waiting.splice(index, 1);
          reject(signal.reason as Error);
        };
        signal.addEventListener('abort', leave, { once: true });
      }),
    release: () => {
      const next = waiting.shift();
      if (next) next.start();
      else free += 1;
    },
    queue: () => waiting.map(({ jobId }) => jobId),
  };
};
