/** The delivery area routes of the fake api, as in `areas-de-entrega/design.md`. */
import type { Answer } from './fake-api';

export interface FakeArea {
  id: string;
  name: string;
  cepStart: string;
  cepEnd: string;
  feeCents: number;
  isActive: boolean;
}

export const area = (
  name: string,
  cepStart: string,
  cepEnd: string,
  feeCents: number,
  isActive = true,
): FakeArea => ({
  id: name.toLowerCase().replaceAll(' ', '-'),
  name,
  cepStart,
  cepEnd,
  feeCents,
  isActive,
});

/** The areas of the design, in the order of registration. */
export const createAreas = (): FakeArea[] => [
  area('Batel', '80420000', '80440999', 1800),
  area('Centro', '80010000', '80060999', 1500),
  area('Água Verde', '80240000', '80250999', 2000),
  area('Santa Felicidade', '82020000', '82030999', 3200, false),
];

export function followAreas(areas: FakeArea[], route: string): Answer {
  const url = new URL(route.split(' ')[1]!, 'http://localhost');
  if (route.startsWith('GET ') && url.pathname === '/api/v1/store/areas') {
    return listPage(areas, url.searchParams);
  }
  return NOT_FOUND;
}

const NOT_FOUND = { status: 404, body: { code: 'NOT_FOUND', message: 'Not found' } };

function listPage(areas: FakeArea[], query: URLSearchParams): Answer {
  const page = Number(query.get('page') ?? 1);
  const pageSize = Math.min(Number(query.get('pageSize') ?? 20), 100);
  const items = areas.slice((page - 1) * pageSize, page * pageSize);
  return { status: 200, body: { items, page, pageSize, totalItems: areas.length } };
}
