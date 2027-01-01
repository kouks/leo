import { type KeyboardEvent, type SubmitEvent, useState } from 'react';

import { offBecause } from '../offBecause';
import { useSteering } from '../useSteering';
import type { MessageBoxProps } from './MessageBox';

export const useMessageBox = ({ jobId, controls, to }: MessageBoxProps) => {
  const steer = useSteering(jobId);
  const [value, setValue] = useState('');
  const text = value.trim();
  const problem = controls.message ?? (text === '' ? 'Type a message first' : null);

  const handleSubmit = async (event: SubmitEvent) => {
    event.preventDefault();
    if (problem !== null || !(await steer('message', { text }))) return;
    // What the owner has typed in the meantime stays.
    setValue((current) => (current === value ? '' : current));
  };
  const handleKeyDown = (event: KeyboardEvent<HTMLFormElement>) => {
    if (event.key !== 'Enter' || !(event.ctrlKey || event.metaKey)) return;
    event.preventDefault();
    event.currentTarget.requestSubmit();
  };
  return {
    label: `Message ${to}`,
    // An agent may be at work again by the time the message is written, unless the job is over.
    field: { value, onChange: setValue, isDisabled: controls.stop !== null },
    notes: offBecause(controls.stop),
    send: offBecause(problem),
    interrupt: { onPress: () => void steer('interrupt'), ...offBecause(controls.interrupt) },
    handleSubmit: (event: SubmitEvent) => void handleSubmit(event),
    handleKeyDown,
  };
};
