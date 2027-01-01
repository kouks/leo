/** Where a command's lines go. */
export type Output = {
  readonly print: (line: string) => void;
  readonly complain: (line: string) => void;
};
