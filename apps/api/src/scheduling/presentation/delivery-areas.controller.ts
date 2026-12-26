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
  UseInterceptors,
} from '@nestjs/common';
import { Access, Current, type CurrentAccess } from '../../shared/http/access.js';
import { ChangeLogInterceptor, LoggedChange } from '../../shared/http/change-log.js';
import { idPipe } from '../../shared/http/id-param.js';
import { pageSchema, type Page, type PageQuery } from '../../shared/http/pagination.js';
import { DeliveryAreas } from '../application/delivery-areas.service.js';
import type { DeliveryArea } from '../infrastructure/delivery-area.repository.js';
import {
  createAreaSchema,
  updateAreaSchema,
  type AreaInput,
  type NewAreaInput,
} from './delivery-area.schemas.js';

/** The delivery areas of the store of who is signed in. */
@Access('owner')
@UseInterceptors(ChangeLogInterceptor)
@Controller('store/areas')
export class DeliveryAreasController {
  constructor(private readonly areas: DeliveryAreas) {}

  @Get()
  list(
    @Current() { store }: CurrentAccess,
    @Query({ schema: pageSchema }) query: PageQuery,
  ): Promise<Page<DeliveryArea>> {
    return this.areas.list(store!.tenantId, query);
  }

  /** 200, and not 201: creating and creating again answer the same. */
  @Post()
  @LoggedChange('area creation')
  @HttpCode(HttpStatus.OK)
  create(
    @Current() { store }: CurrentAccess,
    @Body({ schema: createAreaSchema }) { id, ...data }: NewAreaInput,
  ): Promise<DeliveryArea> {
    return this.areas.create(store!.tenantId, id, data);
  }

  @Get(':id')
  read(
    @Current() { store }: CurrentAccess,
    @Param('id', idPipe) id: string,
  ): Promise<DeliveryArea> {
    return this.areas.get(store!.tenantId, id);
  }

  @Put(':id')
  @LoggedChange('area update')
  update(
    @Current() { store }: CurrentAccess,
    @Param('id', idPipe) id: string,
    @Body({ schema: updateAreaSchema }) data: AreaInput,
  ): Promise<DeliveryArea> {
    return this.areas.update(store!.tenantId, id, data);
  }
}
