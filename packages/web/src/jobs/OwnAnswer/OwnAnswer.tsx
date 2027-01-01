import { Button } from '@/ui/Button/Button';
import { TextField } from '@/ui/TextField/TextField';

import * as css from './OwnAnswer.css';
import { useOwnAnswer } from './OwnAnswer.hooks';

export type OwnAnswerProps = { readonly onAnswer: (text: string) => void };

/** An answer in the owner's own words, in place of a choice. */
export const OwnAnswer = (props: OwnAnswerProps) => {
  const { field, send, handleSubmit } = useOwnAnswer(props);
  return (
    <form className={css.root} onSubmit={handleSubmit}>
      <div className={css.words}>
        <TextField label="Another answer" isLabelHidden placeholder="Something else" {...field} />
      </div>
      <Button type="submit" {...send}>
        Send
      </Button>
    </form>
  );
};
