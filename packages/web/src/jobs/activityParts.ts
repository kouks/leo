import type { Activity } from '@leo/core/activity';

/** One time that a step ran. */
export type Run = {
  /** The `seq` of its first line, which no other run has. */
  readonly id: number;
  /** The step's key. */
  readonly step: string;
  /** Null when the step has run only once. */
  readonly round: number | null;
  /** Newest first. */
  readonly lines: readonly Activity[];
  /** The line that ended it. Null while it has not ended. */
  readonly ending: Activity | null;
};

const keyOf = (step: string, round: number) => `${step} ${round}`;

/**
 * The lines of a job in the runs that they are part of, newest first as they came. A run stands
 * where it began, between the lines about the job itself.
 */
export const partsOf = (activity: readonly Activity[]): readonly (Run | Activity)[] => {
  const runs = Map.groupBy(activity, ({ run }) => run && keyOf(run.step, run.round));
  return activity.flatMap((line): Run | Activity | readonly [] => {
    if (line.run === undefined) return line;
    const { step, round } = line.run;
    const lines = runs.get(keyOf(step, round)) ?? [];
    if (lines.at(-1) !== line) return [];
    const isOnly = round === 1 && !runs.has(keyOf(step, 2));
    const ending = lines.find(({ end }) => end !== undefined) ?? null;
    return { id: line.seq, step, round: isOnly ? null : round, lines, ending };
  });
};

/** How many times each step ran, by its key. */
export const runCounts = (activity: readonly Activity[]): Readonly<Record<string, number>> => {
  const counts: Record<string, number> = {};
  for (const { run } of activity) {
    if (run !== undefined) counts[run.step] = Math.max(counts[run.step] ?? 0, run.round);
  }
  return counts;
};
