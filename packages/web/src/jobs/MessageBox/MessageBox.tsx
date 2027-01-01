import type { ControlProblems } from '@leo/core/controls';

import { Button } from '@/ui/Button/Button';
import { TextArea } from '@/ui/TextArea/TextArea';

import * as css from './MessageBox.css';
import { useMessageBox } from './MessageBox.hooks';

export type MessageBoxProps = { readonly jobId: string; readonly controls: ControlProblems };

/** What the owner says to an agent at work. Ctrl or Cmd and Enter sends it. */
export const MessageBox = (props: MessageBoxProps) => {
  const { field, send, interrupt, handleSubmit, handleKeyDown } = useMessageBox(props);
  return (
    <form className={css.root} onSubmit={handleSubmit} onKeyDown={handleKeyDown}>
      <TextArea label="Message the agent" rows={3} {...field} />
      <div className={css.buttons}>
        <Button type="submit" {...send}>
          Send
        </Button>
        <Button variant="quiet" {...interrupt}>
          Interrupt
        </Button>
      </div>
    </form>
  );
};
