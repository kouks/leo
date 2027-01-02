import type {
  FoundInput,
  InputType,
  IntegrationContext,
} from '@leo/integrations-sdk/defineIntegration';
import { z } from 'zod';

import { ask } from './ask';
import { tidy } from './tidy';

/** Of a page in a database, `properties` has the title under the name that the database gives it. */
const PAGE = z.object({
  id: z.string(),
  url: z.string(),
  properties: z.record(
    z.string(),
    z.object({ title: z.array(z.object({ plain_text: z.string() })).optional() }),
  ),
});
const MARKDOWN = z.object({ markdown: z.string(), truncated: z.boolean() });

const foundOf = ({ id, url, properties }: z.output<typeof PAGE>): FoundInput => {
  const title = Object.values(properties).flatMap((property) => property.title ?? []);
  return { ref: id, title: title.map((part) => part.plain_text).join('') || 'Untitled', url };
};

const ADDRESS = /^https:\/\/(?:[\w-]+\.)*notion\.(?:so|com|site)\//;
const ID =
  /(?:^|[^0-9a-f])([0-9a-f]{8})-?([0-9a-f]{4})-?([0-9a-f]{4})-?([0-9a-f]{4})-?([0-9a-f]{12})$/i;

/** The ID of a page, from that or from the page's address. Null if it is neither. */
export const pageIn = (text: string): string | null => {
  const ref = text.trim();
  if (!ADDRESS.test(ref)) return /^[0-9a-f-]+$/i.test(ref) ? idAt(ref) : null;
  const { pathname, searchParams } = new URL(ref);
  // A page that is open in front of its database.
  return idAt(searchParams.get('p') ?? pathname);
};

const idAt = (text: string): string | null =>
  ID.exec(text)?.slice(1).join('-').toLowerCase() ?? null;

export const findPage = async (
  text: string,
  context: IntegrationContext,
): Promise<FoundInput | null> => {
  const id = pageIn(text);
  return id === null ? null : foundOf(await ask(context, { path: `pages/${id}`, answer: PAGE }));
};

/** What a page says, in Markdown, and that something is missing where it is. */
export const readPage = async (id: string, context: IntegrationContext): Promise<string> =>
  tidy(await ask(context, { path: `pages/${id}/markdown`, answer: MARKDOWN }));

export const searchPages = async (
  query: string,
  context: IntegrationContext,
): Promise<readonly FoundInput[]> => {
  const words = query.trim();
  const { results } = await ask(context, {
    path: 'search',
    answer: z.object({ results: z.array(z.unknown()) }),
    body: {
      ...(words !== '' && { query: words }),
      filter: { property: 'object', value: 'page' },
      page_size: 20,
    },
  });
  // Notion may leave only the ID of a page that it cannot show.
  return results.flatMap((each) => {
    const page = PAGE.safeParse(each).data;
    return page === undefined ? [] : [foundOf(page)];
  });
};

export const page: InputType = {
  id: 'page',
  name: 'Page',
  resolve: findPage,
  search: searchPages,
  snapshot: async ({ ref }, context) => readPage(ref, context),
};
