import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { Access, Current, type CurrentAccess } from '../shared/http/access.js';
import { idPipe } from '../shared/http/id-param.js';
import type { Actor } from '../shared/photos/actor.js';
import {
  availabilitySchema,
  createProductSchema,
  productListSchema,
  updateProductSchema,
  type AvailabilityInput,
  type NewProductInput,
  type ProductInput,
  type ProductListQuery,
} from './product.schemas.js';
import { ProductsService, type Product, type ProductPage } from './products.service.js';

const toActor = ({ user, store }: CurrentAccess): Actor => ({
  tenantId: store!.tenantId,
  userId: user!.id,
});

@Controller('products')
export class ProductsController {
  constructor(private readonly products: ProductsService) {}

  @Get()
  list(
    @Current() { store }: CurrentAccess,
    @Query({ schema: productListSchema }) query: ProductListQuery,
  ): Promise<ProductPage> {
    return this.products.list(store!.tenantId, query);
  }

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

  @Put(':id/availability')
  @HttpCode(HttpStatus.NO_CONTENT)
  setAvailability(
    @Current() access: CurrentAccess,
    @Param('id', idPipe) id: string,
    @Body({ schema: availabilitySchema }) { isAvailable }: AvailabilityInput,
  ): Promise<void> {
    return this.products.setAvailability(toActor(access), id, isAvailable);
  }

  @Put(':id/archive')
  @Access('owner')
  @HttpCode(HttpStatus.NO_CONTENT)
  archive(@Current() access: CurrentAccess, @Param('id', idPipe) id: string): Promise<void> {
    return this.products.archive(toActor(access), id);
  }
}
