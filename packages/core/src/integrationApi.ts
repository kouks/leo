/** What the server tells the web about the integrations. */

/** One of an integration's tokens or settings. */
export type ConfigField = {
  /** Its key in the config: `apiKey`. */
  readonly name: string;
  /** "API key" */
  readonly label: string;
  /** Leo takes a secret and never shows it again. */
  readonly kind: 'text' | 'secret' | 'choice';
  /** What to choose from, for a choice. */
  readonly choices: readonly string[];
  readonly isRequired: boolean;
  /** Whether Leo has one. */
  readonly isStored: boolean;
  /** What Leo has. Null for nothing, and for a secret. */
  readonly value: string | null;
};

export type IntegrationSummary = {
  readonly id: string;
  readonly name: string;
  readonly isEnabled: boolean;
  /** Whether Leo has all that it needs. Without that it can't be switched on. */
  readonly isConfigured: boolean;
  /** The names of what it provides: "Ticket", "Search", "Comment". */
  readonly inputs: readonly string[];
  readonly tools: readonly string[];
  readonly actions: readonly string[];
  readonly fields: readonly ConfigField[];
};

/** What `PATCH /api/integrations/:id` takes. What is not in there stays as it is. */
export type IntegrationChange = {
  readonly isEnabled?: boolean;
  /** By the name of the field. An empty text clears it. */
  readonly config?: Readonly<Record<string, string>>;
};

/** One of them has changed: this is all of them now. It is no event of a job, so it has no id. */
export type IntegrationsMessage = {
  readonly type: 'integrations';
  readonly integrations: readonly IntegrationSummary[];
};
