import type { ReactNode } from 'react';
import { Label, VisuallyHidden } from 'react-aria-components';

import type { FieldProps as Props } from '../field';
import { FieldNotes } from '../FieldNotes/FieldNotes';
import * as css from './Field.css';

export type FieldProps = Props & { readonly children: ReactNode };

/** What goes around the control of any field: its label, and what is said under it. */
export const Field = (props: FieldProps) => {
  const { label, isLabelHidden = false, children } = props;
  const name = <Label className={css.label}>{label}</Label>;
  return (
    <>
      {isLabelHidden ? <VisuallyHidden>{name}</VisuallyHidden> : name}
      {children}
      <FieldNotes {...props} />
    </>
  );
};
