import type { Integration } from '@leo/core/integration';
import { github } from '@leo/integrations-github/github';
import { linear } from '@leo/integrations-linear/linear';
import { notion } from '@leo/integrations-notion/notion';

/** What Leo connects to, in the order the UI shows it. A new integration gets its line here. */
export const INTEGRATIONS: readonly Integration[] = [github, linear, notion];
