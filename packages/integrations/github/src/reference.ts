/** How a repository's address starts, for a browser and for git. */
const HOST = /^(?:git@github\.com:|(?:https?:\/\/)?(?:www\.)?github\.com\/)/;
/**
 * Never with a `-` at the start, which `gh` would take for an option, nor with `..`, which leads to
 * the rest of GitHub's API.
 */
const FULL_NAME = /^\w[\w-]*\/(?!\.\.?$)[\w.-]+$/;

/** `acme/web`, from that, from an address, or from `web` alone if there is a default organization. */
export const repositoryIn = (text: string, owner?: string): string | null => {
  const name = text
    .trim()
    .replace(HOST, '')
    .replace(/(?:\.git)?\/?$/, '');
  const full = name.includes('/') || owner === undefined ? name : `${owner}/${name}`;
  return FULL_NAME.test(full) ? full : null;
};

export type IssueReference = { readonly repository: string; readonly number: string };

/** The repository and the number in `acme/web#12`, or in the address of an issue or pull request. */
export const issueIn = (text: string, owner?: string): IssueReference | null => {
  const [, before = '', number = ''] =
    /^(.+?)(?:#|\/pull\/|\/issues\/)(\d+)(?:[/?#].*)?$/.exec(text.trim()) ?? [];
  const repository = repositoryIn(before, owner);
  return repository === null ? null : { repository, number };
};
