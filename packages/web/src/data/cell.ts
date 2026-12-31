/** A value that tells its listeners when it changes. */
export type Cell<T> = {
  readonly get: () => T;
  readonly set: (value: T) => void;
  /** Returns the way to stop. */
  readonly subscribe: (listener: () => void) => () => void;
};

export const createCell = <T>(first: T): Cell<T> => {
  let value = first;
  const listeners = new Set<() => void>();
  return {
    get: () => value,
    set: (next) => {
      value = next;
      for (const listener of listeners) listener();
    },
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
};
