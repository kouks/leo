/** What every field takes besides its value. */
export type FieldProps = {
  readonly label: string;
  /** Leaves the label to screen readers, where a placeholder already says it. */
  readonly isLabelHidden?: boolean;
  /** Shows under the field: the title of the ticket that was typed. */
  readonly description?: string;
  /** Marks the field as wrong and says what to do. */
  readonly errorMessage?: string;
  /** Disables the field and says why, in place of the description. */
  readonly disabledReason?: string;
};

/** The same, as React Aria's fields take it. */
export const fieldState = ({ errorMessage, disabledReason }: FieldProps) => ({
  // Whoever says what is wrong decides when it is right. The browser would not send the form again.
  validationBehavior: 'aria' as const,
  ...(errorMessage !== undefined && { isInvalid: true }),
  ...(disabledReason !== undefined && { isDisabled: true }),
});
