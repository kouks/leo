export type AskKind = 'question' | 'permission' | 'review' | 'plan';

/** One of the answers to choose from. */
export type Choice = {
  readonly id: string;
  /** What its button says: "Approve". */
  readonly label: string;
  /** What choosing it means, in a line. */
  readonly hint?: string;
  /** Whether the owner has to say why. */
  readonly needsNote?: boolean;
};

/** Something only the owner can decide. */
export type Ask = {
  readonly kind: AskKind;
  /** The question in a line. */
  readonly prompt: string;
  /** What exactly it is about, such as the command to run. */
  readonly code?: string;
  /** Why the agent wants it, in its own words. */
  readonly reason?: string;
  /** The commands that `ALWAYS` allows, by how they start: `npm install`. Only where it is a choice. */
  readonly rule?: string;
  readonly choices: readonly Choice[];
  /** Whether the owner may answer in their own words instead. */
  readonly takesText?: boolean;
};

/** What the owner said: one of the choices, or their own words. */
export type Answer =
  { readonly choice: string; readonly note?: string } | { readonly text: string };

/** Something the owner was asked, and what they said to it. */
export type Answered = { readonly ask: Ask; readonly answer: Answer };

/** The choice that allows an agent a kind of command for good. */
export const ALWAYS = 'always';

/** The rule the owner allowed for good, or null. */
export const ruleIn = ({ ask, answer }: Answered): string | null =>
  'choice' in answer && answer.choice === ALWAYS ? (ask.rule ?? null) : null;

/** An ask that waits for the owner. */
export type InboxItem = {
  readonly id: string;
  readonly jobId: string;
  /** The step that asks, or the one that is out of rounds. A key of the job's template. */
  readonly step: string;
  /** ISO time. */
  readonly raisedAt: string;
  readonly ask: Ask;
};

/** Why an answer does not answer the ask, or null when it does. */
export const answerProblem = ({ choices, takesText }: Ask, answer: Answer): string | null => {
  if ('text' in answer) {
    if (takesText !== true) return 'This takes one of its choices, not free text';
    return answer.text.trim() === '' ? 'The answer is empty' : null;
  }
  const choice = choices.find(({ id }) => id === answer.choice);
  if (choice === undefined) return `There is no choice "${answer.choice}"`;
  const isMissing = choice.needsNote === true && (answer.note ?? '').trim() === '';
  return isMissing ? `"${choice.label}" needs a note` : null;
};
