/**
 * Stands in for Linear and Notion inside the Leo that a test starts, which loads it with
 * `NODE_OPTIONS`. It answers Leo's requests to them, and only for these keys. Everything else goes
 * where it was going.
 */

const LINEAR_KEY = 'lin_api_right';
const NOTION_TOKEN = 'ntn_right';

const TICKET = {
  identifier: 'LIN-482',
  title: 'Fix sum',
  url: 'https://linear.app/acme/issue/LIN-482/fix-sum',
  description: '- sum(1, 2) is 3',
  priorityLabel: 'High',
  state: { name: 'Todo' },
  labels: { nodes: [] },
  assignee: null,
  project: null,
  comments: { pageInfo: { hasNextPage: false }, nodes: [] },
};

type Sent = { readonly query: string; readonly variables: { readonly number?: number } };

const linear = (_: string, headers: Headers, body: unknown): Response => {
  if (headers.get('authorization') !== LINEAR_KEY) {
    const error = { message: 'No', extensions: { code: 'AUTHENTICATION_ERROR' } };
    return Response.json({ errors: [error] }, { status: 401 });
  }
  const { query, variables } = JSON.parse(String(body)) as Sent;
  if (query.includes('teams(')) return Response.json({ data: { teams: { nodes: [] } } });
  const isThere = variables.number === undefined || variables.number === 482;
  return Response.json({ data: { issues: { nodes: isThere ? [TICKET] : [] } } });
};

const pageOf = (digit: string, title: string) => {
  const id = `${digit.repeat(8)}-0000-4000-8000-000000000000`;
  const url = `https://www.notion.so/${id.replaceAll('-', '')}`;
  return { id, url, properties: { title: { title: [{ plain_text: title }] } } };
};
const PAGES = [pageOf('a', 'House style'), pageOf('b', 'Numbers')];

const notion = (path: string, headers: Headers): Response => {
  const refuse = (status: number, code: string) =>
    Response.json({ object: 'error', code, message: 'No' }, { status });
  if (headers.get('authorization') !== `Bearer ${NOTION_TOKEN}`) return refuse(401, 'unauthorized');
  if (path === '/v1/users/me') return Response.json({ id: 'leo' });
  if (path === '/v1/search') return Response.json({ results: PAGES });
  const page = PAGES.find(({ id }) => path.startsWith(`/v1/pages/${id}`));
  if (page === undefined) return refuse(404, 'object_not_found');
  const markdown = `What ${page.properties.title.title[0]?.plain_text ?? ''} says.`;
  return Response.json(path.endsWith('/markdown') ? { markdown, truncated: false } : page);
};

const SERVICES: Readonly<Record<string, typeof linear>> = {
  'api.linear.app': linear,
  'api.notion.com': notion,
};

const toOthers = globalThis.fetch;
globalThis.fetch = async (input, init) => {
  const { host, pathname } = new URL(input instanceof Request ? input.url : input);
  const service = SERVICES[host];
  return service?.(pathname, new Headers(init?.headers), init?.body) ?? toOthers(input, init);
};
