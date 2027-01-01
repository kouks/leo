import { Fragment, type ReactNode } from 'react';

import type { Answer, Ask, Choice } from '@leo/core/ask';

import { Button } from '@/ui/Button/Button';
import { TextArea } from '@/ui/TextArea/TextArea';

import { OwnAnswer } from '../OwnAnswer/OwnAnswer';
import * as css from './AskForm.css';
import { useAskForm } from './AskForm.hooks';

export type AskFormProps = {
  /** Its question is the heading above this. */
  readonly ask: Ask;
  readonly onAnswer: (answer: Answer) => void;
  /** What it is about, under the reason. */
  readonly children?: ReactNode;
};

const hintList = (hints: readonly Choice[]) => (
  <dl className={css.hints}>
    {hints.map(({ id, label, hint }) => (
      <Fragment key={id}>
        <dt className={css.choice}>{label}</dt>
        <dd className={css.hint}>{hint}</dd>
      </Fragment>
    ))}
  </dl>
);

/** What the owner needs to know to answer, and every way to answer. */
export const AskForm = (props: AskFormProps) => {
  const { reason, hints, note, answers, handleWords } = useAskForm(props);
  const { code, takesText = false } = props.ask;
  return (
    <>
      {code !== undefined && <code className={css.code}>{code}</code>}
      {reason !== undefined && <p className={css.reason}>{reason}</p>}
      {hints.length > 0 && hintList(hints)}
      {props.children}
      {note !== null && (
        <div className={css.note}>
          <TextArea {...note} isLabelHidden />
        </div>
      )}
      <div className={css.answers}>
        {answers.map(({ id, label, button }) => (
          <Button key={id} {...button}>
            {label}
          </Button>
        ))}
        {takesText && <OwnAnswer onAnswer={handleWords} />}
      </div>
    </>
  );
};
