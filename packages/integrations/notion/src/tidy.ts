const UNKNOWN = /<unknown\b([^>]*?)\/?>(?:<\/unknown>)?/g;
const CHILD_PAGE = /<page\b[^>]*?\burl="([^"]*)"[^>]*>([^<]*)<\/page>/g;

/**
 * Notion's Markdown has tags of its own. Most say what they are. These stand for something that is
 * not in the text, and Leo does not go after it.
 */
export const tidy = ({
  markdown,
  truncated,
}: {
  readonly markdown: string;
  readonly truncated: boolean;
}): string => {
  const text = markdown
    .replaceAll(UNKNOWN, (_, attributes: string) => {
      const [, kind = 'something'] = /\balt="([^"]+)"/.exec(attributes) ?? [];
      return `[Left out: ${kind.replaceAll('_', ' ')}]`;
    })
    .replaceAll(CHILD_PAGE, '[$2]($1) (a page of its own, left out)');
  return truncated ? `${text}\n\n[Left out: the rest of this long page]` : text;
};
