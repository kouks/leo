import type { ControlProblems } from '@leo/core/controls';

import { Button } from '@/ui/Button/Button';

import * as css from './JobControls.css';
import { useJobControls } from './JobControls.hooks';

export type JobControlsProps = { readonly jobId: string; readonly controls: ControlProblems };

/** Halts a job, or ends it for good. Stopping asks first, where the buttons are. */
export const JobControls = (props: JobControlsProps) => {
  const { isAsking, handleKeyDown, halt, stop, confirm, keep } = useJobControls(props);
  if (isAsking) {
    return (
      <div className={css.root} onKeyDown={handleKeyDown}>
        <Button key="confirm" variant="danger" autoFocus {...confirm}>
          Stop job
        </Button>
        <Button key="keep" {...keep}>
          Keep
        </Button>
      </div>
    );
  }
  return (
    <div className={css.root}>
      <Button key="halt" {...halt} />
      <Button key="stop" {...stop}>
        Stop
      </Button>
    </div>
  );
};
