/** The public routes of the fake api, as in `vitrine-e-carrinho/design.md`. */
import type { AvailableDay } from '../src/app/loja/[slug]/horario/to-picker-days';
import { answerAvailability, fakeDays } from './fake-availability';
import { catalog, type Product } from './fake-products';

export interface FakeStore {
  id: string;
  name: string;
  phone: string;
  /** `null` with the pickup off or without an address, as the api sends it. */
  pickupAddress: string | null;
  /** From the newest to the oldest. */
  products: Product[];
  /** Every date from today to the limit of the store. */
  days: AvailableDay[];
}

export const SLUG = 'casa-jacinta';

/** The published stores, by their address. A store that leaves it is not published any more. */
export const publishedStores = () =>
  new Map<string, FakeStore>([
    [
      SLUG,
      {
        id: 'store-casa-jacinta',
        name: 'Casa Jacinta',
        phone: '41999990000',
        pickupAddress: null,
        products: catalog(),
        days: fakeDays(),
      },
    ],
  ]);

const NOT_FOUND = { status: 404, body: { code: 'NOT_FOUND', message: 'Not found' } };

// As the api does with `?ids=`: no empty list, and no more than one order takes.
const UNUSABLE = { status: 422, body: { code: 'VALIDATION_ERROR', message: 'Invalid ids' } };
const areUsable = (ids: string[]) => ids.every(Boolean) && ids.length <= 20;

const listed = ({ id, name, priceCents, photos }: Product) => ({
  id,
  name,
  priceCents,
  photoUrl: photos[0]!.url,
});

const shown = ({ id, name, description, priceCents, photos }: Product) => ({
  id,
  name,
  description,
  priceCents,
  photos,
});

export function answerStorefront(stores: Map<string, FakeStore>, route: string) {
  const url = new URL(route.replace('GET ', ''), 'http://localhost');
  const [, slug = '', resource, id] =
    /^\/api\/v1\/stores\/([^/]+)(\/products|\/availability)?(?:\/([^/]+))?$/.exec(url.pathname) ??
    [];
  const store = stores.get(slug);
  if (!store) return NOT_FOUND;
  if (resource === '/availability') return answerAvailability(store.days, url.searchParams);
  if (!resource) {
    const { id, name, phone, pickupAddress } = store;
    return { status: 200, body: { id, name, phone, pickupAddress } };
  }

  const onSale = store.products.filter((product) => product.isAvailable);
  if (id) {
    const found = onSale.find((product) => product.id === id);
    return found ? { status: 200, body: shown(found) } : NOT_FOUND;
  }
  const ids = url.searchParams.get('ids')?.split(',');
  if (ids && !areUsable(ids)) return UNUSABLE;
  return { status: 200, body: pageOf(onSale, url.searchParams) };
}

/** With `ids`, only the ones asked for that are on sale. */
function pageOf(onSale: Product[], query: URLSearchParams) {
  const ids = query.get('ids')?.split(',');
  const found = ids ? onSale.filter((product) => ids.includes(product.id)) : onSale;
  const page = Number(query.get('page') ?? 1);
  const pageSize = Math.min(Number(query.get('pageSize') ?? 20), 100);
  const items = found.slice((page - 1) * pageSize, page * pageSize).map(listed);
  return { items, page, pageSize, totalItems: found.length };
}
