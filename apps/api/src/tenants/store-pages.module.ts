import { Module } from '@nestjs/common';
import { PhotosModule } from '../shared/photos/photos.module.js';
import { StoreSettingsController } from './store-settings.controller.js';
import { StoreSettingsService } from './store-settings.service.js';
import { StoresController } from './stores.controller.js';
import { TenantsModule } from './tenants.module.js';

/** The routes that show the logo. Only the api has the storage, so the worker must not load them. */
@Module({
  imports: [TenantsModule, PhotosModule],
  controllers: [StoresController, StoreSettingsController],
  providers: [StoreSettingsService],
})
export class StorePagesModule {}
