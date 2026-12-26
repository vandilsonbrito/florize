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

export function followAreas(areas: FakeArea[], route: string, body: string): Answer {
  const url = new URL(route.split(' ')[1]!, 'http://localhost');
  if (route.startsWith('GET ') && url.pathname === '/api/v1/store/areas') {
    return listPage(areas, url.searchParams);
  }
  if (route === 'POST /api/v1/store/areas') return save(areas, JSON.parse(body) as FakeArea);
  const [, method, id, isSwitch] =
    /^(GET|PUT) \/api\/v1\/store\/areas\/([^/]+?)(\/active)?$/.exec(route) ?? [];
  const found = areas.find((item) => item.id === id);
  if (!found) return NOT_FOUND;
  if (method === 'GET') return { status: 200, body: found };
  if (isSwitch) return turn(areas, found, (JSON.parse(body) as FakeArea).isActive);
  return save(areas, { ...(JSON.parse(body) as FakeArea), id: found.id });
}

function turn(areas: FakeArea[], found: FakeArea, isActive: boolean): Answer {
  const refusal = isActive ? findOverlap(areas, found) : undefined;
  if (refusal) return refusal;
  found.isActive = isActive;
  return { status: 204 };
}

/** Creates the area or, with an id that the store has, changes it. */
function save(areas: FakeArea[], values: FakeArea): Answer {
  const index = areas.findIndex(({ id }) => id === values.id);
  // Turning on and off is not a change of the data.
  const saved = { ...values, isActive: areas[index]?.isActive ?? true };
  const refusal = saved.isActive ? findOverlap(areas, saved) : undefined;
  if (refusal) return refusal;
  areas[index === -1 ? areas.length : index] = saved;
  return { status: 200, body: saved };
}

function findOverlap(areas: FakeArea[], wanted: FakeArea): Answer | undefined {
  const other = areas.find(
    (item) =>
      item.id !== wanted.id &&
      item.isActive &&
      item.cepStart <= wanted.cepEnd &&
      wanted.cepStart <= item.cepEnd,
  );
  if (!other) return undefined;
  const { name, cepStart, cepEnd } = other;
  return { status: 409, body: { code: 'AREA_OVERLAP', details: { name, cepStart, cepEnd } } };
}

export interface FakePickup {
  isEnabled: boolean;
  address: string | null;
}

/** The pickup of the design. */
export const createPickup = (): FakePickup => ({
  isEnabled: true,
  address: 'Rua das Camélias, 210, Batel',
});

interface PickupStore {
  pickup: FakePickup;
  areas: FakeArea[];
  isPublished: boolean;
}

export function followPickup(store: PickupStore, route: string, body: string): Answer {
  if (route.startsWith('GET ')) return { status: 200, body: store.pickup };
  const { isEnabled } = JSON.parse(body) as FakePickup;
  // A published store keeps at least one way to receive.
  const lacksWay = isEnabled ? !store.pickup.address : !store.areas.some((item) => item.isActive);
  if (store.isPublished && lacksWay) {
    return { status: 409, body: { code: 'STORE_INCOMPLETE' } };
  }
  store.pickup.isEnabled = isEnabled;
  return { status: 204 };
}

/** What the lookup answers for a CEP: the area that is on, and whether the pickup is offered. */
export function lookupCep(areas: FakeArea[], pickup: FakePickup, route: string): Answer {
  const cep = new URL(route.split(' ')[1]!, 'http://localhost').searchParams.get('cep')!;
  const isPickupOffered = pickup.isEnabled && pickup.address !== null;
  const found = areas.find((item) => item.isActive && item.cepStart <= cep && cep <= item.cepEnd);
  const served = found && { areaName: found.name, feeCents: found.feeCents };
  return { status: 200, body: { isServed: Boolean(found), ...served, isPickupOffered } };
}

const NOT_FOUND = { status: 404, body: { code: 'NOT_FOUND', message: 'Not found' } };

function listPage(areas: FakeArea[], query: URLSearchParams): Answer {
  const page = Number(query.get('page') ?? 1);
  const pageSize = Math.min(Number(query.get('pageSize') ?? 20), 100);
  const items = areas.slice((page - 1) * pageSize, page * pageSize);
  return { status: 200, body: { items, page, pageSize, totalItems: areas.length } };
}
