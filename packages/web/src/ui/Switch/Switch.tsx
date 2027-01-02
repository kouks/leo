import { SwitchButton, SwitchField, VisuallyHidden } from 'react-aria-components';

import { type FieldProps, fieldState } from '../field';
import * as field from '../Field/Field.css';
import { FieldNotes } from '../FieldNotes/FieldNotes';
import * as css from './Switch.css';

export type SwitchProps = Omit<FieldProps, 'errorMessage'> & {
  readonly isSelected: boolean;
  readonly onChange: (isSelected: boolean) => void;
  /** Puts the label before it, and the switch at the end of the line. */
  readonly isInline?: boolean;
};

/** A setting that is on or off. Its label names the setting, and never says "On" or "Off". */
export const Switch = (props: SwitchProps) => {
  const { label, isLabelHidden = false, isInline = false, isSelected, onChange } = props;
  return (
    <SwitchField className={field.root} {...{ isSelected, onChange }} {...fieldState(props)}>
      <SwitchButton className={isInline ? css.inline : css.button}>
        <span className={css.track} />
        {isLabelHidden ? <VisuallyHidden>{label}</VisuallyHidden> : label}
      </SwitchButton>
      <FieldNotes {...props} />
    </SwitchField>
  );
};
