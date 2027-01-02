import { Dialog } from 'react-aria-components';

import { Button } from '@/ui/Button/Button';
import { TextField } from '@/ui/TextField/TextField';

import * as css from './NameForm.css';
import { useNameForm } from './NameForm.hooks';

export type NameFormProps = {
  /** What it does, for screen readers: "New view". */
  readonly title: string;
  /** The name so far. */
  readonly name?: string;
  readonly onSave: (name: string) => void;
};

/** Gives a view its name. It closes the popover of a `DialogTrigger` around it when it is done. */
export const NameForm = (props: NameFormProps) => {
  const { field, handleSubmit } = useNameForm(props);
  return (
    <Dialog className={css.root} aria-label={props.title}>
      {({ close }) => (
        <form
          className={css.form}
          onSubmit={(event) => {
            handleSubmit(event, close);
          }}
        >
          <TextField
            label="Name"
            isLabelHidden
            placeholder="Name"
            maxLength={40}
            autoFocus
            {...field}
          />
          <Button type="submit" variant="primary">
            Save
          </Button>
        </form>
      )}
    </Dialog>
  );
};
