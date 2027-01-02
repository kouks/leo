import type { FocusEvent } from 'react';

/** The pointer or the keyboard came to something that stands for this step, or left it. */
export type OnLight = (step: string, isLit: boolean) => void;

/** For a button that stands for a step: says when the owner is on it. */
export const lightingOf = (step: string, onLight?: OnLight) => ({
  onHoverStart: () => onLight?.(step, true),
  onHoverEnd: () => onLight?.(step, false),
  onFocus: ({ target }: FocusEvent) => {
    // A press leaves the focus on the button too, and then it goes by the pointer.
    if (target.matches(':focus-visible')) onLight?.(step, true);
  },
  onBlur: ({ target }: FocusEvent) => {
    // A press on a card takes the focus to its run, with the pointer still on the card.
    if (!target.matches(':hover')) onLight?.(step, false);
  },
});
