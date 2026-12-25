/** A page of the list, as in `produtos/design.md`. */
export interface ProductSummary {
  total: number;
  onSale: number;
}

export interface ProductItem {
  id: string;
  name: string;
  priceCents: number;
  isAvailable: boolean;
  photoCount: number;
  photoUrl: string | null;
}

export interface ProductPage {
  items: ProductItem[];
  page: number;
  pageSize: number;
  /** The result of the search. */
  totalItems: number;
  /** The whole store. */
  summary: ProductSummary;
}

/** One product, with all that the form shows. */
export interface Product {
  id: string;
  name: string;
  description: string | null;
  priceCents: number;
  isAvailable: boolean;
  photos: { id: string; url: string }[];
}
