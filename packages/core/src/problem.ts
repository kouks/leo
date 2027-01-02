/** What the server answers when it refuses. */
export type Problem = {
  /** In words for the owner. */
  readonly error: string;
  /** What is wrong with each field of what was sent, by its name. */
  readonly fields?: Readonly<Record<string, string>>;
};
