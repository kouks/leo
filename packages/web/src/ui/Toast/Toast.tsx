import { Button } from '../Button/Button';
import type { ToastContent } from '../toasts';
import * as css from './Toast.css';
import { useToast } from './Toast.hooks';

export type ToastProps = ToastContent & {
  /** The toast has left the screen. */
  readonly onGone: () => void;
};

/** A word about something that was just done. Screens show one with `showToast`. */
export const Toast = (props: ToastProps) => {
  const { isLeaving, handlers, handleAction } = useToast(props);
  return (
    <div className={isLeaving ? css.leaving : css.arriving} {...handlers}>
      {props.text}
      {props.action !== undefined && (
        <Button variant="onInk" onPress={handleAction}>
          {props.action.label}
        </Button>
      )}
    </div>
  );
};
