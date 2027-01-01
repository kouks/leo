import type { Dispatch, SetStateAction } from 'react';
import { TextArea, TextField } from 'react-aria-components';

import type { ControlProblems } from '@leo/core/controls';

import { Button } from '@/ui/Button/Button';

import * as css from './MessageBox.css';
import { useMessageBox } from './MessageBox.hooks';

export type MessageBoxProps = {
  readonly jobId: string;
  readonly controls: ControlProblems;
  /** Who hears it: the name of a step. */
  readonly to: string;
  /** What is typed so far. */
  readonly text: string;
  readonly onTextChange: Dispatch<SetStateAction<string>>;
};

/** What the owner says to an agent, while it hears them. Ctrl or Cmd and Enter sends it. */
export const MessageBox = (props: MessageBoxProps) => {
  const { label, field, send, interrupt, handleSubmit, handleKeyDown } = useMessageBox(props);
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
      </TextField>
    </form>
  );
};
