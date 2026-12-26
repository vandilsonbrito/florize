import { z } from 'zod';

const DEFAULT_PAGE_SIZE = 20;
const MAX_PAGE_SIZE = 100;
// Far beyond any real list, and small enough for the database to skip.
const MAX_PAGE = 1_000_000;

const positiveInteger = z.coerce.number().int().min(1);

/** A larger page is not an error: it is the largest one. */
export const pageSchemaOf = (defaultSize: number) =>
  z.object({
    page: positiveInteger.max(MAX_PAGE).default(1),
    pageSize: positiveInteger
      .default(defaultSize)
      .transform((size) => Math.min(size, MAX_PAGE_SIZE)),
  });

export const pageSchema = pageSchemaOf(DEFAULT_PAGE_SIZE);

export type PageQuery = z.infer<typeof pageSchema>;

export interface Page<Item> extends PageQuery {
  items: Item[];
  totalItems: number;
}

export const toSkipTake = ({ page, pageSize }: PageQuery) => ({
  skip: (page - 1) * pageSize,
  take: pageSize,
});
