import { useEffect, useState } from 'react';

import { TOKENS } from '@/theme/tokens';

import type { ToastProps } from './Toast';

const WITH_ACTION_MS = 5000;
const PLAIN_MS = 2600;
const EXIT_MS = parseInt(TOKENS.duration.exit);

/** Whether the pointer or the focus is on the toast. */
const useHold = () => {
  const [isHovered, setHovered] = useState(false);
  const [isFocused, setFocused] = useState(false);
  const set = (change: (is: boolean) => void, is: boolean) => () => {
    change(is);
  };
  return {
    isHeld: isHovered || isFocused,
    handlers: {
      onPointerEnter: set(setHovered, true),
      onPointerLeave: set(setHovered, false),
      onFocus: set(setFocused, true),
      onBlur: set(setFocused, false),
    },
  };
};

/** How often Tab has been pressed since the toast came. */
const useTabPresses = () => {
  const [presses, setPresses] = useState(0);
  useEffect(() => {
    const handleKey = ({ key }: KeyboardEvent) => {
      if (key === 'Tab') setPresses((before) => before + 1);
    };
    addEventListener('keydown', handleKey);
    return () => {
      removeEventListener('keydown', handleKey);
    };
  }, []);
  return presses;
};

/**
 * A toast leaves by itself, but not while it is held. Each Tab press starts its time again, so its
 * action can be reached by keyboard.
 */
export const useToast = ({ action, onGone }: ToastProps) => {
  const { isHeld, handlers } = useHold();
  const tabPresses = useTabPresses();
  const [isLeaving, setLeaving] = useState(false);
  const stay = action === undefined ? PLAIN_MS : WITH_ACTION_MS;

  const leave = () => {
    setLeaving(true);
  };

  useEffect(() => {
    if (isHeld || isLeaving) return;
    const timer = setTimeout(leave, stay);
    return () => {
      clearTimeout(timer);
    };
  }, [isHeld, isLeaving, stay, tabPresses]);

  useEffect(() => {
    if (!isLeaving) return;
    const timer = setTimeout(onGone, EXIT_MS);
    return () => {
      clearTimeout(timer);
    };
  }, [isLeaving, onGone]);

  const handleAction = () => {
    action?.onPress();
    leave();
  };
  return { isLeaving, handlers, handleAction };
};
