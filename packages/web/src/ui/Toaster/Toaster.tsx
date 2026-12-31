import { Toast } from '../Toast/Toast';
import * as css from './Toaster.css';
import { useToaster } from './Toaster.hooks';

/** Where toasts appear. It is always there, or a screen reader would miss the first one. */
export const Toaster = () => {
  const { toast, handleGone } = useToaster();
  return (
    <div className={css.root}>
      <div className={css.place} role="status">
        {toast !== null && <Toast key={toast.id} {...toast} onGone={handleGone} />}
      </div>
    </div>
  );
};
