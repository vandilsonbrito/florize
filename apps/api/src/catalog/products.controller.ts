import { Body, Controller, Post } from '@nestjs/common';
import { Access, Current, type CurrentAccess } from '../shared/http/access.js';
import type { Actor } from './actor.js';
import { createProductSchema, type NewProductInput } from './product.schemas.js';
import { ProductsService, type Product } from './products.service.js';

const toActor = ({ user, store }: CurrentAccess): Actor => ({
  tenantId: store!.tenantId,
  userId: user!.id,
});

@Controller('products')
export class ProductsController {
  constructor(private readonly products: ProductsService) {}

  @Post()
  @Access('owner')
  create(
    @Current() access: CurrentAccess,
    @Body({ schema: createProductSchema }) input: NewProductInput,
  ): Promise<Product> {
    return this.products.create(toActor(access), input);
  }
}
