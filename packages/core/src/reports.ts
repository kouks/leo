import type { StepReport } from './executor';

/** Resolves once the report is in the job's log, and never if the run is over before that. */
export type Report = (report: StepReport) => Promise<void>;

type Waiting = { readonly report: StepReport; readonly taken: () => void };

/** What a tool or an action says while its step waits for something else. */
export const createReports = () => {
  const waiting: Waiting[] = [];
  let arrived = Promise.withResolvers<null>();
  const report: Report = (said) =>
    new Promise((taken) => {
      waiting.push({ report: said, taken });
      arrived.resolve(null);
    });

  return {
    report,
    /** What comes from `source`, and each report as soon as it is there. */
    async *among<T>(
      source: AsyncIterable<T>,
    ): AsyncGenerator<{ readonly item: T } | Pick<Waiting, 'report'>> {
      const items = source[Symbol.asyncIterator]();
      let next = items.next();
      try {
        for (;;) {
          const first = await Promise.race([next, arrived.promise]);
          arrived = Promise.withResolvers();
          for (const { report, taken } of waiting.splice(0)) {
            yield { report };
            // Whoever reads this has come back for more, so the report is in the log.
            taken();
          }
          if (first === null) continue;
          if (first.done === true) return;
          yield { item: first.value };
          next = items.next();
        }
      } finally {
        await items.return?.();
      }
    },
  };
};
