import type { Attempt } from '@/data/api';

/** How long the owner has stopped typing before Leo is asked. */
const PAUSE_MS = 300;

export type Question<T> = {
  readonly ask: () => Promise<Attempt<T>>;
  readonly onAnswer: (answer: Attempt<T>) => void;
  readonly isUrgent?: boolean;
};

/** Asks Leo while the owner types. Only the answer to the last question counts. */
export const createLookup = () => {
  let last = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;
  /** Whatever was asked, nobody waits for the answer any more. */
  const forget = (): void => {
    clearTimeout(timer);
    last += 1;
  };
  return {
    forget,
    look: <T>({ ask, onAnswer, isUrgent = false }: Question<T>): void => {
      forget();
      const own = last;
      const send = async () => {
        const answer = await ask();
        if (own === last) onAnswer(answer);
      };
      timer = setTimeout(() => void send(), isUrgent ? 0 : PAUSE_MS);
    },
  };
};
