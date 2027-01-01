import { routeAt, type RouteName } from './routes';

/** Goes to a page of Leo. The browser fires `popstate` only for back and forward. */
export const navigate = (path: string): void => {
  history.pushState({ from: location.pathname }, '', path);
  dispatchEvent(new PopStateEvent('popstate'));
};

/** The page that led to this one. Null for a page that was opened by its address. */
export const cameFrom = (): RouteName | null => {
  // The browser keeps it with the page's place in its history, so a reload doesn't lose it.
  const state = history.state as { readonly from?: string } | null;
  return routeAt(state?.from ?? '')?.name ?? null;
};
