import { Injectable, Logger } from '@nestjs/common';
import { getViolatedConstraint } from '../shared/database/database-errors.js';
import { DatabaseService } from '../shared/database/database.service.js';
import { ConflictError } from '../shared/errors/app-errors.js';
import type { Actor } from '../shared/photos/actor.js';
import { PhotosService } from '../shared/photos/photos.service.js';
import { StorePublicationService } from './store-publication.service.js';
import type { StoreSettingsInput } from './store-settings.schema.js';
import { StoreRepository, type StoreSettings } from './store.repository.js';

/** The settings as the screen receives them: with where to read the logo. */
export type StoreSettingsView = StoreSettings & { logoUrl: string | null };

@Injectable()
export class StoreSettingsService {
  private readonly log = new Logger(StoreSettingsService.name);

  constructor(
    private readonly database: DatabaseService,
    private readonly stores: StoreRepository,
    private readonly publication: StorePublicationService,
    private readonly photos: PhotosService,
  ) {}

  async get(tenantId: string): Promise<StoreSettingsView> {
    return this.withLogoUrl(tenantId, await this.find(tenantId));
  }

  async save(actor: Actor, input: StoreSettingsInput): Promise<StoreSettingsView> {
    await this.assertNewLogoUploaded(actor, input.logoPhotoId);
    return this.withLogoUrl(actor.tenantId, await this.update(actor.tenantId, input));
  }

  private find(tenantId: string): Promise<StoreSettings> {
    return this.database.withTenant(tenantId, (tx) => this.stores.findSettings(tx));
  }

  /** The storage is asked only about a logo that changes, and never inside a transaction. */
  private async assertNewLogoUploaded(actor: Actor, logoPhotoId?: string | null): Promise<void> {
    if (!logoPhotoId) return;
    const saved = await this.find(actor.tenantId);
    if (logoPhotoId === saved.logoPhotoId) return;
    await this.photos.assertUploaded(actor, [logoPhotoId], 'logoPhotoId');
  }

  private async withLogoUrl(tenantId: string, settings: StoreSettings): Promise<StoreSettingsView> {
    const logoUrl = await this.photos.findLogoUrl(tenantId, settings.logoPhotoId);
    return { ...settings, logoUrl };
  }

  private async update(tenantId: string, input: StoreSettingsInput): Promise<StoreSettings> {
    try {
      return await this.database.withTenant(tenantId, async (tx) => {
        const store = await this.publication.lock(tx);
        await this.publication.assertKeepsPublished(tx, { ...store, ...input });
        return this.stores.updateSettings(tx, input);
      });
    } catch (error) {
      // The database decides, so that two stores do not get the same address at the same time.
      if (getViolatedConstraint(error) !== 'tenants_slug_key') throw error;
      throw new ConflictError('SLUG_TAKEN', { fields: [{ path: 'slug', code: 'SLUG_TAKEN' }] });
    }
  }

  async setPublished(tenantId: string, userId: string, isPublished: boolean): Promise<void> {
    const hasChanged = await this.database.withTenant(tenantId, async (tx) => {
      const store = await this.publication.lock(tx);
      // Asking again for the same state is not an error: it may be a double click.
      if (store.isPublished === isPublished) return false;
      await this.publication.assertKeepsPublished(tx, { ...store, isPublished });
      await this.stores.updatePublication(tx, isPublished);
      return true;
    });
    if (!hasChanged) return;

    const message = isPublished ? 'store published' : 'store unpublished';
    this.log.log({ tenantId, userId }, message);
  }
}
