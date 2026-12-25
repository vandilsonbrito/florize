/** What the person asked to see. */
export interface ListQuery {
  search: string;
  page: number;
}

/** The same limit of the name of a product. */
export const MAX_SEARCH = 80;

// The api refuses a greater page. The last one opens instead, as for any page that is gone.
const MAX_PAGE = 1_000_000;

export function readListQuery(params: Record<string, string | string[] | undefined>): ListQuery {
  const first = (value?: string | string[]) => [value].flat()[0] ?? '';
  const page = Number(first(params.pagina));
  return {
    search: first(params.busca).trim().slice(0, MAX_SEARCH),
    page: Number.isInteger(page) && page > 0 ? Math.min(page, MAX_PAGE) : 1,
  };
}

/** The search and the page stay in the address, so going back brings them again. */
export function listAddress({ search, page }: ListQuery): string {
  const params = new URLSearchParams();
  if (search) params.set('busca', search);
  if (page > 1) params.set('pagina', String(page));
  return `/painel/produtos${params.size ? `?${params}` : ''}`;
}
