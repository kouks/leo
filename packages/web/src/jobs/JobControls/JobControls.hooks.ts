import { type KeyboardEvent, useState } from 'react';

import { offBecause } from '../offBecause';
import { useSteering } from '../useSteering';
import type { JobControlsProps } from './JobControls';

export const useJobControls = ({ jobId, controls }: JobControlsProps) => {
  const steer = useSteering(jobId);
  const [stop, setStop] = useState<'untouched' | 'asks' | 'kept'>('untouched');
  const handleKeep = () => {
    setStop('kept');
  };
  const isPaused = controls.resume === null;
  return {
    isAsking: stop === 'asks' && controls.stop === null,
    handleKeyDown: (event: KeyboardEvent) => {
      if (event.key === 'Escape') handleKeep();
    },
    halt: {
      children: isPaused ? 'Resume' : 'Pause',
      onPress: () => void steer(isPaused ? 'resume' : 'pause'),
      ...(!isPaused && offBecause(controls.pause)),
    },
    stop: {
      // It comes back after the question, and gets the focus back too.
      autoFocus: stop !== 'untouched',
      onPress: () => {
        setStop('asks');
      },
      ...offBecause(controls.stop),
    },
    confirm: {
      onPress: () => {
        handleKeep();
        void steer('stop');
      },
    },
    keep: { onPress: handleKeep },
  };
};
