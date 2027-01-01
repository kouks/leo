export type ToastContent = {
  readonly text: string;
  /** One thing to do about it: "Undo". */
  readonly action?: { readonly label: string; readonly onPress: () => void };
  /** Called once the toast is off the screen, or another one takes its place. */
  readonly onEnd?: () => void;
};

/** The number tells a toast from the one before it, even if they say the same. */
export type ShownToast = ToastContent & { readonly id: number };

let shown: ShownToast | null = null;
let count = 0;
const listeners = new Set<() => void>();

const change = (next: ShownToast | null) => {
  const before = shown;
  shown = next;
  for (const listener of listeners) listener();
  before?.onEnd?.();
};

/** Shows a toast, from anywhere. It takes the place of the one on screen. */
export const showToast = (toast: ToastContent): void => {
  change({ ...toast, id: ++count });
};

export const clearToast = (): void => {
  change(null);
};

export const shownToast = (): ShownToast | null => shown;

export const subscribeToToasts = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};
