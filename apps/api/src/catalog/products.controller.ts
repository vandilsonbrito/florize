import { Body, Controller, Get, Param, Post, Put } from '@nestjs/common';
import { Access, Current, type CurrentAccess } from '../shared/http/access.js';
import { idPipe } from '../shared/http/id-param.js';
import type { Actor } from './actor.js';
import {
  createProductSchema,
  updateProductSchema,
  type NewProductInput,
  type ProductInput,
} from './product.schemas.js';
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

  @Get(':id')
  @Access('owner')
  read(@Current() { store }: CurrentAccess, @Param('id', idPipe) id: string): Promise<Product> {
    return this.products.get(store!.tenantId, id);
  }

  @Put(':id')
  @Access('owner')
  update(
    @Current() access: CurrentAccess,
    @Param('id', idPipe) id: string,
    @Body({ schema: updateProductSchema }) input: ProductInput,
  ): Promise<Product> {
    return this.products.update(toActor(access), id, input);
  }
}
