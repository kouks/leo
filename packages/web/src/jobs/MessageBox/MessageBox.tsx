import { TextArea, TextField } from 'react-aria-components';

import type { ControlProblems } from '@leo/core/controls';

import { Button } from '@/ui/Button/Button';
import { FieldNotes } from '@/ui/FieldNotes/FieldNotes';

import * as css from './MessageBox.css';
import { useMessageBox } from './MessageBox.hooks';

export type MessageBoxProps = {
  readonly jobId: string;
  readonly controls: ControlProblems;
  /** Who hears it: the name of a step. */
  readonly to: string;
};

/** What the owner says to an agent at work. Ctrl or Cmd and Enter sends it. */
export const MessageBox = (props: MessageBoxProps) => {
  const { label, field, notes, send, interrupt, handleSubmit, handleKeyDown } =
    useMessageBox(props);
  return (
    <form onSubmit={handleSubmit} onKeyDown={handleKeyDown}>
      <TextField className={css.root} aria-label={label} {...field}>
        <div className={css.box}>
          <TextArea className={css.words} rows={1} placeholder={label} />
          <Button variant="quiet" {...interrupt}>
            Interrupt
          </Button>
          <Button variant="primary" type="submit" icon="send" label="Send" {...send} />
        </div>
        <FieldNotes {...notes} />
      </TextField>
    </form>
  );
};
