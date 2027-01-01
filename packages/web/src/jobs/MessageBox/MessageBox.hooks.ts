import type { KeyboardEvent, SubmitEvent } from 'react';

import { offBecause } from '../offBecause';
import { useSteering } from '../useSteering';
import type { MessageBoxProps } from './MessageBox';

export const useMessageBox = (props: MessageBoxProps) => {
  const { jobId, controls, to, text: value, onTextChange } = props;
  const steer = useSteering(jobId);
  const text = value.trim();

  const handleSubmit = async (event: SubmitEvent) => {
    event.preventDefault();
    if (text === '' || !(await steer('message', { text }))) return;
    // What the owner has typed in the meantime stays.
    onTextChange((current) => (current === value ? '' : current));
  };
  const handleKeyDown = (event: KeyboardEvent<HTMLFormElement>) => {
    if (event.key !== 'Enter' || !(event.ctrlKey || event.metaKey)) return;
    event.preventDefault();
    event.currentTarget.requestSubmit();
  };
  return {
    label: `Message ${to}`,
    field: { value, onChange: onTextChange },
    send: offBecause(text === '' ? 'Type a message first' : null),
    interrupt: { onPress: () => void steer('interrupt'), ...offBecause(controls.interrupt) },
    handleSubmit: (event: SubmitEvent) => void handleSubmit(event),
    handleKeyDown,
  };
};
