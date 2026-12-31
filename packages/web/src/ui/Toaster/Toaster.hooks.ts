import { useSyncExternalStore } from 'react';

import { clearToast, shownToast, subscribeToToasts } from '../toasts';

export const useToaster = () => ({
  toast: useSyncExternalStore(subscribeToToasts, shownToast),
  handleGone: clearToast,
});
