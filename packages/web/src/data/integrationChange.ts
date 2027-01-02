import type { IntegrationChange, IntegrationSummary } from '@leo/core/integrationApi';
import type { Problem } from '@leo/core/problem';

import { attempt } from './api';
import type { Cell } from './cell';
import type { LeoState } from './leoState';

/** Returns why Leo refused, or null. The store has the change by then. */
export type ChangeIntegration = (id: string, change: IntegrationChange) => Promise<Problem | null>;

export const createIntegrationChange =
  (state: Cell<LeoState>): ChangeIntegration =>
  async (id, change) => {
    const path = `/api/integrations/${id}`;
    const { value, problem } = await attempt<IntegrationSummary>('PATCH', path, change);
    const { integrations } = state.get();
    if (value !== null && integrations !== null) {
      const changed = integrations.map((each) => (each.id === id ? value : each));
      state.set({ ...state.get(), integrations: changed });
    }
    return problem;
  };
