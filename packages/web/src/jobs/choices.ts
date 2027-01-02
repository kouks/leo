import type { Option } from '@/ui/options';

/** A value that jobs can have, and how many do. */
export type Choice = Option & { readonly count: number };

/** What jobs can be filtered by, such as their status. */
export type Property = {
  readonly id: string;
  readonly name: string;
  readonly choices: readonly Choice[];
  /** The ids of the values it lets through. Empty while it filters nothing. */
  readonly chosen: readonly string[];
  /** The Filter menu has it among its quick filters, and not by its own name. */
  readonly isQuickOnly?: boolean;
};
