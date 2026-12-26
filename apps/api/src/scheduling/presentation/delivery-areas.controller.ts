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
import { DeliveryLookup, type DeliveryAnswer } from '../application/delivery-lookup.js';
import { DeliveryAreas } from '../application/delivery-areas.service.js';
import type { DeliveryArea } from '../infrastructure/delivery-area.repository.js';
import {
  areaSwitchSchema,
  cepQuerySchema,
  createAreaSchema,
  updateAreaSchema,
  type AreaInput,
  type AreaSwitchInput,
  type CepQuery,
  type NewAreaInput,
} from './delivery-area.schemas.js';

/** The delivery areas of the store of who is signed in. */
@Access('owner')
@UseInterceptors(ChangeLogInterceptor)
@Controller('store/areas')
export class DeliveryAreasController {
  constructor(
    private readonly areas: DeliveryAreas,
    private readonly delivery: DeliveryLookup,
  ) {}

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

  /** Declared before `:id`, which would take `lookup` for the id of an area. */
  @Get('lookup')
  lookup(
    @Current() { store }: CurrentAccess,
    @Query({ schema: cepQuerySchema }) { cep }: CepQuery,
  ): Promise<DeliveryAnswer> {
    return this.delivery.byCep(store!.tenantId, cep);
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

  @Put(':id/active')
  @LoggedChange('area switch')
  @HttpCode(HttpStatus.NO_CONTENT)
  setActive(
    @Current() { store }: CurrentAccess,
    @Param('id', idPipe) id: string,
    @Body({ schema: areaSwitchSchema }) { isActive }: AreaSwitchInput,
  ): Promise<void> {
    return this.areas.setActive(store!.tenantId, id, isActive);
  }
}
