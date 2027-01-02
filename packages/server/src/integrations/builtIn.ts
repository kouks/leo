import type { Integration } from '@leo/core/integration';
import { github } from '@leo/integrations-github/github';

/** What Leo connects to, in the order the UI shows it. A new integration gets its line here. */
export const INTEGRATIONS: readonly Integration[] = [github];
