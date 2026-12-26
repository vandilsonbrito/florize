/** What the server and the browser share about the list of the store. */
export const PAGE_SIZE = 24;

export interface ListedProduct {
  id: string;
  name: string;
  priceCents: number;
  photoUrl: string;
}

export interface ProductPage {
  items: ListedProduct[];
  page: number;
  pageSize: number;
  totalItems: number;
}
