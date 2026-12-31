import { FieldError, Text } from 'react-aria-components';

import type { FieldProps } from '../field';
import * as css from '../Field/Field.css';

export type FieldNotesProps = Pick<FieldProps, 'description' | 'errorMessage' | 'disabledReason'>;

/** What is said under a control. */
export const FieldNotes = ({ description, errorMessage, disabledReason }: FieldNotesProps) => {
  const note = disabledReason ?? description;
  return (
    <>
      <FieldError className={css.error}>{errorMessage}</FieldError>
      {note !== undefined && (
        <Text slot="description" className={css.note}>
          {note}
        </Text>
      )}
    </>
  );
};
