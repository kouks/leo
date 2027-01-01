/** What a link to an address needs. An address outside Leo opens in a new tab. */
export const linkTo = (href: string) =>
  URL.canParse(href) ? { href, target: '_blank', rel: 'noopener' } : { href };
