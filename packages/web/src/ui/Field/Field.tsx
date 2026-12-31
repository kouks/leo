import type { ReactNode } from 'react';
import { FieldError, Label, Text, VisuallyHidden } from 'react-aria-components';

import type { FieldProps as Props } from '../field';
import * as css from './Field.css';

export type FieldProps = Props & { readonly children: ReactNode };

/** What goes around the control of any field: its label, and what is said under it. */
export const Field = (props: FieldProps) => {
  const { label, isLabelHidden = false, errorMessage, children } = props;
  const note = props.disabledReason ?? props.description;
  const name = <Label className={css.label}>{label}</Label>;
  return (
    <>
      {isLabelHidden ? <VisuallyHidden>{name}</VisuallyHidden> : name}
      {children}
      <FieldError className={css.error}>{errorMessage}</FieldError>
      {note !== undefined && (
        <Text slot="description" className={css.note}>
          {note}
        </Text>
      )}
    </>
  );
};
