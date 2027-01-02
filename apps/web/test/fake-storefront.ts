/** The public routes of the fake api, as in `vitrine-e-carrinho/design.md`. */
import type { AvailableDay } from '../src/app/loja/[slug]/horario/to-picker-days';
import type { Address } from '../src/lib/time-choice';
import { answerAvailability, fakeDays } from './fake-availability';
import { catalog, type Product } from './fake-products';

export interface FakeArea {
  cepStart: string;
  cepEnd: string;
  name: string;
  feeCents: number;
}

export interface FakeStore {
  id: string;
  name: string;
  phone: string;
  /** `null` with the pickup off or without an address, as the api sends it. */
  pickupAddress: string | null;
  logoUrl: string | null;
  /** The name of one of the colours of the store, as `leaf`. */
  brandColor: string;
  isDeliveryOffered: boolean;
  isPaymentSimulated: boolean;
  /** The active delivery areas. */
  areas: FakeArea[];
  /** What ViaCEP knows, by CEP. */
  addresses: Map<string, Address>;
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
        logoUrl: null,
        brandColor: 'rose',
        isDeliveryOffered: true,
        isPaymentSimulated: false,
        areas: [
          { cepStart: '80420000', cepEnd: '80440999', name: 'Batel', feeCents: 1800 },
          { cepStart: '80010000', cepEnd: '80060999', name: 'Centro', feeCents: 1500 },
        ],
        addresses: new Map([
          [
            '80420000',
            {
              street: 'Rua Comendador Araújo',
              neighborhood: 'Batel',
              city: 'Curitiba',
              state: 'PR',
            },
          ],
          [
            '80010000',
            { street: 'Rua XV de Novembro', neighborhood: 'Centro', city: 'Curitiba', state: 'PR' },
          ],
        ]),
        products: catalog(),
        days: fakeDays(),
      },
    ],
  ]);

const NOT_FOUND = { status: 404, body: { code: 'NOT_FOUND', message: 'Not found' } };

// As the api does with `?ids=`: no empty list, and no more than one order takes.
const UNUSABLE = { status: 422, body: { code: 'VALIDATION_ERROR', message: 'Invalid ids' } };
const areUsable = (ids: string[]) => ids.every(Boolean) && ids.length <= 20;

function answerCep(store: FakeStore, resource: string, cep: string) {
  const area = store.areas.find((item) => item.cepStart <= cep && cep <= item.cepEnd);
  if (resource === '/address') {
    return { status: 200, body: { address: (area && store.addresses.get(cep)) ?? null } };
  }
  const isPickupOffered = store.pickupAddress !== null;
  const body = area
    ? { isServed: true, areaName: area.name, feeCents: area.feeCents, isPickupOffered }
    : { isServed: false, isPickupOffered };
  return { status: 200, body };
}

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
    /^\/api\/v1\/stores\/([^/]+)(\/products|\/availability|\/delivery|\/address)?(?:\/([^/]+))?$/.exec(
      url.pathname,
    ) ?? [];
  const store = stores.get(slug);
  if (!store) return NOT_FOUND;
  if (resource === '/availability') return answerAvailability(store.days, url.searchParams);
  if (resource === '/delivery' || resource === '/address') {
    return answerCep(store, resource, url.searchParams.get('cep') ?? '');
  }
  if (!resource) {
    const { id, name, phone, pickupAddress, logoUrl, brandColor } = store;
    const { isDeliveryOffered, isPaymentSimulated } = store;
    const brand = { logoUrl, brandColor };
    const body = {
      id,
      name,
      phone,
      pickupAddress,
      ...brand,
      isDeliveryOffered,
      isPaymentSimulated,
    };
    return { status: 200, body };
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
