/** The product routes of the fake api, as in `produtos/design.md`. */
export interface Product {
  id: string;
  name: string;
  description: string | null;
  priceCents: number;
  isAvailable: boolean;
  photos: { id: string; url: string }[];
}

/** A photo that the browser draws without asking for anything. */
export const PHOTO_URL =
  'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" width="4" height="5"/>';

export const product = (id: string, name: string, changes: Partial<Product> = {}): Product => ({
  id,
  name,
  description: null,
  priceCents: 18900,
  isAvailable: true,
  photos: [{ id: `${id}-photo`, url: PHOTO_URL }],
  ...changes,
});

/** The list of the capture, from the newest to the oldest. */
export const catalog = (): Product[] => [
  product('astromelias', 'Buquê de astromélias', { photos: photos('astromelias', 3) }),
  product('zinias', 'Zínias do campo', { priceCents: 11900, photos: photos('zinias', 2) }),
  product('cravos', 'Cravos rosa', { priceCents: 12900, photos: photos('cravos', 2) }),
  product('tulipas', 'Tulipas', { priceCents: 15900, photos: photos('tulipas', 4) }),
  product('lavandas', 'Lavandas no vaso', { priceCents: 9900 }),
  product('anemonas', 'Anêmonas', { priceCents: 14900, photos: photos('anemonas', 2) }),
  product('lilas', 'Astromélias lilás', { priceCents: 13900, isAvailable: false }),
];

function photos(productId: string, count: number): Product['photos'] {
  return Array.from({ length: count }, (_, index) => ({
    id: `${productId}-photo-${index}`,
    url: PHOTO_URL,
  }));
}

const normalize = (text: string) =>
  text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();

export function listProducts(products: Product[], query: URLSearchParams) {
  const search = normalize(query.get('search') ?? '');
  const found = products.filter(({ name }) => normalize(name).includes(search));
  const page = Number(query.get('page') ?? 1);
  const pageSize = Math.min(Number(query.get('pageSize') ?? 20), 100);
  const items = found.slice((page - 1) * pageSize, page * pageSize).map((item) => ({
    id: item.id,
    name: item.name,
    priceCents: item.priceCents,
    isAvailable: item.isAvailable,
    photoCount: item.photos.length,
    photoUrl: item.photos[0]?.url ?? null,
  }));
  const summary = {
    total: products.length,
    onSale: products.filter(({ isAvailable }) => isAvailable).length,
  };
  return {
    status: 200,
    body: { items, page, pageSize, totalItems: found.length, summary },
  };
}

/** The answer of a route about one product, or `null` when the route is another one. */
export function followProduct(products: Product[], route: string, body: string) {
  if (route === 'POST /api/v1/products') return saveProduct(products, body);
  const archived = /^PUT \/api\/v1\/products\/([^/]+)\/archive$/.exec(route);
  if (archived) {
    const index = products.findIndex(({ id }) => id === archived[1]);
    if (index < 0) return { status: 404, body: { code: 'NOT_FOUND' } };
    products.splice(index, 1);
    return { status: 204 };
  }
  const single = /^(GET|PUT) \/api\/v1\/products\/([^/?]+)$/.exec(route);
  if (single) {
    const [, method, id] = single;
    const item = products.find((found) => found.id === id);
    if (!item) return { status: 404, body: { code: 'NOT_FOUND' } };
    return method === 'GET' ? { status: 200, body: item } : saveProduct(products, body, item);
  }
  const availability = /^PUT \/api\/v1\/products\/([^/]+)\/availability$/.exec(route);
  if (!availability) return null;
  const item = products.find(({ id }) => id === availability[1]);
  if (!item) return { status: 404, body: { code: 'NOT_FOUND' } };
  const { isAvailable } = JSON.parse(body) as { isAvailable: boolean };
  if (isAvailable && item.photos.length === 0) {
    return { status: 409, body: { code: 'PRODUCT_WITHOUT_PHOTO' } };
  }
  item.isAvailable = isAvailable;
  return { status: 204 };
}

/** What the body of `POST` and `PUT /products` has. */
export interface ProductBody {
  id?: string;
  name: string;
  description: string | null;
  priceCents: number;
  isAvailable?: boolean;
  photoIds: string[];
}

/**
 * As the api: `description` and `photoIds` always come, a product without a photo is not on sale,
 * and without `isAvailable` what is stored stays.
 */
function saveProduct(products: Product[], body: string, stored?: Product) {
  const sent = JSON.parse(body) as ProductBody;
  const missing = ['description', 'photoIds'].filter((key) => !(key in sent));
  if (missing.length) {
    const fields = missing.map((path) => ({ path, code: 'REQUIRED' }));
    return { status: 422, body: { code: 'VALIDATION_FAILED', fields } };
  }
  // A new product sent again with the same id stays one.
  const current = stored ?? products.find(({ id }) => id === sent.id);
  const saved: Product = {
    id: current?.id ?? sent.id!,
    name: sent.name,
    description: sent.description || null,
    priceCents: sent.priceCents,
    isAvailable: sent.photoIds.length > 0 && (sent.isAvailable ?? current?.isAvailable ?? true),
    photos: sent.photoIds.map((id) => ({ id, url: PHOTO_URL })),
  };
  if (current) products.splice(products.indexOf(current), 1, saved);
  else products.unshift(saved);
  return { status: stored ? 200 : 201, body: saved };
}
