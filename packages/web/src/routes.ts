/** Every page's path. A page without a screen yet shows as not found. */
const PATHS = {
  dashboard: '/',
  job: '/jobs/:id',
  history: '/history',
  newJob: '/new',
  template: '/templates/:id',
  step: '/steps/:id',
  integrations: '/integrations',
} as const;

export type RouteName = keyof typeof PATHS;

export type Route = { readonly name: RouteName; readonly id: string | null };

type IdOf<Name extends RouteName> = (typeof PATHS)[Name] extends `${string}:id` ? [id: string] : [];

/** The address of a page: `href('job', id)`. */
export const href = <Name extends RouteName>(name: Name, ...[id]: IdOf<Name>): string =>
  PATHS[name].replace(':id', () => encodeURIComponent(id ?? ''));

/** The page at a path. Null when there is none. */
export const routeAt = (path: string): Route | null => {
  for (const name of Object.keys(PATHS) as RouteName[]) {
    const match = new RegExp(`^${PATHS[name].replace(':id', '([^/]+)')}$`).exec(path);
    if (match === null) continue;
    try {
      return { name, id: match[1] === undefined ? null : decodeURIComponent(match[1]) };
    } catch {
      return null;
    }
  }
  return null;
};
