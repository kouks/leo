import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';

import type { Answer } from '@leo/core/ask';

import { useAnswer } from '@/data/useLeo';
import { clearToast, showToast } from '@/ui/toasts';

import { answeredWord } from '../answeredWord';
import type { TurnPanelProps } from './TurnPanel';

/** The last item there was: the panel still shows it while it shuts. */
const useLast = (item: TurnPanelProps['item']) => {
  const [last, setLast] = useState(item);
  if (item !== null && item.id !== last?.id) setLast(item);
  return last;
};

/** An answer can be taken back while its toast is there. Ends that when the owner looks away. */
const useSendOnLeave = () => {
  useEffect(() => {
    const handleChange = () => {
      if (document.visibilityState === 'hidden') clearToast();
    };
    document.addEventListener('visibilitychange', handleChange);
    return () => {
      document.removeEventListener('visibilitychange', handleChange);
      clearToast();
    };
  }, []);
};

/** Puts the focus on the question when the page opens with one, and keeps its place afterwards. */
const useTurnFocus = (isOpen: boolean) => {
  const root = useRef<HTMLDivElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    heading.current?.focus();
  }, []);
  useLayoutEffect(() => {
    if (!isOpen && root.current?.contains(document.activeElement)) root.current.focus();
  }, [isOpen]);
  return { root, heading };
};

/** Leo has no way back from an answer, so it gets one only when the owner can't take it back. */
export const useTurnPanel = ({ item }: TurnPanelProps) => {
  const send = useAnswer();
  const shown = useLast(item);
  const [answeredId, setAnsweredId] = useState<string | null>(null);
  const isOpen = item !== null && item.id !== answeredId;
  const refs = useTurnFocus(isOpen);
  useSendOnLeave();

  const reopen = () => {
    flushSync(() => {
      setAnsweredId(null);
    });
    refs.heading.current?.focus();
  };
  const deliver = async (id: string, answer: Answer) => {
    const error = await send(id, answer);
    // Another tab may have answered first, and then there is nothing left to do.
    if (error === null || error === 'late') return;
    reopen();
    showToast({ text: 'Answer not sent' });
  };
  const handleAnswer = (answer: Answer) => {
    // A second press while the panel shuts is no second answer.
    if (!isOpen) return;
    let isTakenBack = false;
    const handleUndo = () => {
      isTakenBack = true;
      reopen();
    };
    setAnsweredId(item.id);
    showToast({
      text: answeredWord(item.ask, answer),
      action: { label: 'Undo', onPress: handleUndo },
      onEnd: () => {
        if (!isTakenBack) void deliver(item.id, answer);
      },
    });
  };
  return { shown, isOpen, refs, handleAnswer };
};
