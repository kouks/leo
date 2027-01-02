import { href } from './routes';

/** Tells the app. The browser fires this event by itself only for back and forward. */
const tell = () => dispatchEvent(new PopStateEvent('popstate'));

/** Goes to a page of Leo. */
export const navigate = (address: string): void => {
  history.pushState({ from: location.pathname + location.search }, '', address);
  tell();
};

/** Changes the address of this page, so that Back doesn't come back to the old one. */
export const replace = (address: string): void => {
  history.replaceState(history.state, '', address);
  tell();
};

/** The view of the jobs that led to this page. The first one, if another page did. */
export const cameFrom = (): string => {
  // The browser keeps it with the page's place in its history, so a reload doesn't lose it.
  const state = history.state as { readonly from?: string } | null;
  const from = state?.from ?? '';
  return from.split('?')[0] === href('jobs') ? from : href('jobs');
};
