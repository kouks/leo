import type { StreamMessage } from '@leo/core/api';

import type { Answer } from './api';
import type { Cell } from './cell';
import { applyMessage, type LeoState } from './leoState';

/** Brings what Leo answers and what its stream says together in one state. */
export type Loader = {
  /** Changes the state by what `take` makes of the answer. Null means there is no such thing. */
  readonly load: <T>(
    answer: Promise<Answer<T>>,
    take: (value: T | null) => Partial<LeoState>,
  ) => Promise<void>;
  readonly receive: (message: StreamMessage) => void;
};

export const createLoader = (state: Cell<LeoState>, onFailure: () => void): Loader => {
  let lastSeq = 0;
  let loads = 0;
  /** What came while something was loading: the answer may be older. */
  let meanwhile: readonly StreamMessage[] = [];

  return {
    load: async (answer, take) => {
      loads += 1;
      const { value, error } = await answer;
      loads -= 1;
      if (error === null || error === 'missing') {
        state.set(meanwhile.reduce(applyMessage, { ...state.get(), ...take(value) }));
      } else onFailure();
      if (loads === 0) meanwhile = [];
    },
    receive: (message) => {
      if (message.type === 'job') {
        if (message.job.seq <= lastSeq) return;
        lastSeq = message.job.seq;
      }
      if (loads > 0) meanwhile = [...meanwhile, message];
      state.set(applyMessage(state.get(), message));
    },
  };
};
