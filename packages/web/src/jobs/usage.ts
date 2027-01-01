const COMPACT = new Intl.NumberFormat('en', { notation: 'compact' });

/** "184k tokens". Null when a job has used none. */
export const usageOf = (tokens: number): string | null =>
  tokens === 0 ? null : `${COMPACT.format(tokens).replace('K', 'k')} tokens`;
