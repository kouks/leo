/** Disables a control when something is in the way of it. */
export const offBecause = (problem: string | null) =>
  problem === null ? {} : { disabledReason: problem };
