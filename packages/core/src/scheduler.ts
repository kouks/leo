/** Hands out a fixed number of slots, first come, first served. */
export type Scheduler = {
  /** Takes a slot if one is free. */
  readonly tryTake: () => boolean;
  /** Joins the queue. Resolves once a slot is the job's. Leaves and rejects if the signal aborts. */
  readonly wait: (jobId: string, signal: AbortSignal) => Promise<void>;
  /** Gives a slot back. The first job in the queue gets it. */
  readonly release: () => void;
  /** Hands out nothing more until `letGo`. Whoever has a slot keeps it. */
  readonly hold: () => void;
  readonly letGo: () => void;
  /** The ids of the jobs that wait for a slot, first in line first. */
  readonly queue: () => readonly string[];
  /** How many jobs have a slot or wait for one, if the next one to come has to wait. Otherwise 0. */
  readonly ahead: () => number;
};

type Place = { readonly jobId: string; readonly start: () => void };

/** Waits at the end of the line, until it starts or the signal aborts. */
const join = (line: Place[], jobId: string, signal: AbortSignal): Promise<void> =>
  new Promise((start, reject) => {
    const place = { jobId, start };
    line.push(place);
    const leave = () => {
      const index = line.indexOf(place);
      // It may have got its slot by now, which whoever has it gives back.
      if (index === -1) return;
      line.splice(index, 1);
      reject(signal.reason as Error);
    };
    signal.addEventListener('abort', leave, { once: true });
  });

export const createScheduler = (slots: number): Scheduler => {
  let free = slots;
  let isHeld = false;
  const waiting: Place[] = [];
  const handOut = (): void => {
    while (!isHeld && free > 0) {
      const next = waiting.shift();
      if (next === undefined) return;
      free -= 1;
      next.start();
    }
  };

  return {
    tryTake: () => {
      if (isHeld || free === 0) return false;
      free -= 1;
      return true;
    },
    wait: (jobId, signal) => join(waiting, jobId, signal),
    release: () => {
      free += 1;
      handOut();
    },
    hold: () => {
      isHeld = true;
    },
    letGo: () => {
      isHeld = false;
      handOut();
    },
    queue: () => waiting.map(({ jobId }) => jobId),
    ahead: () => (isHeld || free === 0 ? slots - free + waiting.length : 0),
  };
};
