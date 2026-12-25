import { Body, Controller, Get, Param, ParseUUIDPipe, Patch } from '@nestjs/common';
import { z } from 'zod';
import {
  DatabaseService,
  type TenantTransaction,
} from '../src/shared/database/database.service.js';
import { NotFoundError } from '../src/shared/errors/app-errors.js';
import { Access, Current, type CurrentAccess } from '../src/shared/http/access.js';

/*
 * Routes over the table `test_items`, written as those of a real resource of a store: the store
 * comes from the access, and an id that is malformed, missing or of another store is the same 404.
 */

export interface Item {
  id: string;
  name: string;
}

const itemSchema = z.object({ name: z.string() });
const itemId = new ParseUUIDPipe({ exceptionFactory: () => new NotFoundError() });

export async function createItem(
  { client, tenantId }: TenantTransaction,
  name: string,
): Promise<string> {
  const [item] = await client.$queryRaw<Item[]>`
    INSERT INTO test_items (tenant_id, name) VALUES (${tenantId}::uuid, ${name}) RETURNING id`;
  return item!.id;
}

const listItems = ({ client, tenantId }: TenantTransaction) =>
  client.$queryRaw<Item[]>`
    SELECT id, name FROM test_items WHERE tenant_id = ${tenantId}::uuid ORDER BY id`;

// Without a mark, as a route whose author forgot it.
@Controller('items')
export class ItemsController {
  constructor(private readonly database: DatabaseService) {}

  @Get()
  list(@Current() { store }: CurrentAccess): Promise<Item[]> {
    return this.database.withTenant(store!.tenantId, listItems);
  }

  @Get(':id')
  async read(@Current() { store }: CurrentAccess, @Param('id', itemId) id: string): Promise<Item> {
    const [item] = await this.database.withTenant(
      store!.tenantId,
      ({ client, tenantId }) => client.$queryRaw<Item[]>`
        SELECT id, name FROM test_items WHERE tenant_id = ${tenantId}::uuid AND id = ${id}::uuid`,
    );
    if (!item) throw new NotFoundError();
    return item;
  }

  @Access('owner')
  @Patch(':id')
  async rename(
    @Current() { store }: CurrentAccess,
    @Param('id', itemId) id: string,
    @Body({ schema: itemSchema }) { name }: z.infer<typeof itemSchema>,
  ): Promise<Item> {
    const [item] = await this.database.withTenant(
      store!.tenantId,
      ({ client, tenantId }) => client.$queryRaw<Item[]>`
        UPDATE test_items SET name = ${name}
        WHERE tenant_id = ${tenantId}::uuid AND id = ${id}::uuid
        RETURNING id, name`,
    );
    if (!item) throw new NotFoundError();
    return item;
  }
}

@Access('storefront')
@Controller('stores/:slug/items')
export class StorefrontItemsController {
  constructor(private readonly database: DatabaseService) {}

  @Get()
  list(@Current() { store }: CurrentAccess): Promise<Item[]> {
    return this.database.withTenant(store!.tenantId, listItems);
  }
}
