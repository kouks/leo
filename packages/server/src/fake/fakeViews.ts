import type { SavedView } from '@leo/core/api';

/** The views that the made-up jobs' owner has saved. */
export const VIEWS: readonly Omit<SavedView, 'id'>[] = [
  { name: 'acme/web', query: 'repository=acme%2Fweb' },
  { name: 'Sent back', query: 'rounds=2' },
];
