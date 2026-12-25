import { getSessionHeaders } from '../../../lib/access';
import { apiFetch } from '../../../lib/api-fetch';

// The most that the api gives in one answer.
const PAGE_SIZE = 100;

interface ListPage<Item> {
  items: Item[];
  totalItems: number;
}

/** Every item of a list of the api, however many pages it has. */
export async function readWholeList<Item>(path: string): Promise<ListPage<Item>> {
  const first = await readPage<Item>(path, 1);
  const otherPages = Math.max(Math.ceil(first.totalItems / PAGE_SIZE) - 1, 0);
  const others = await Promise.all(
    Array.from({ length: otherPages }, (_, index) => readPage<Item>(path, index + 2)),
  );

  return {
    items: [first, ...others].flatMap(({ items }) => items),
    totalItems: first.totalItems,
  };
}

async function readPage<Item>(path: string, page: number): Promise<ListPage<Item>> {
  const response = await apiFetch(`${path}?page=${page}&pageSize=${PAGE_SIZE}`, {
    headers: await getSessionHeaders(),
  });
  if (!response.ok) throw new Error(`GET ${path} answered ${response.status}`);
  return (await response.json()) as ListPage<Item>;
}
