import type { FoundInput } from '@leo/core/integration';

/** A Notion page's ID, or the end of a Linear project's address. */
const FOR_MACHINES = /^[0-9a-f-]{12,}$/;

/** What people know something by besides its title: `LIN-482`. */
export const referenceOf = ({ ref, title }: FoundInput): string | undefined =>
  ref === title || FOR_MACHINES.test(ref) ? undefined : ref;
