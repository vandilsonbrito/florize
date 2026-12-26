import { Module } from '@nestjs/common';
import { IdentityModule } from '../identity/index.js';
import { OutboxModule } from '../shared/outbox/outbox.module.js';
import { InvitationAcceptanceService } from './invitation-acceptance.service.js';
import { InvitationLinksController } from './invitation-links.controller.js';
import { InvitationRepository } from './invitation.repository.js';
import { InvitationsController } from './invitations.controller.js';
import { InvitationsService } from './invitations.service.js';
import { MeController } from './me.controller.js';
import { MembershipRepository } from './membership.repository.js';
import { MembershipsService } from './memberships.service.js';
import { PickupController } from './pickup.controller.js';
import { PickupService } from './pickup.service.js';
import { SignupController } from './signup.controller.js';
import { SignupService } from './signup.service.js';
import { StorePublicationService } from './store-publication.service.js';
import { StoreScheduleService } from './store-schedule.service.js';
import { StoreSettingsController } from './store-settings.controller.js';
import { StoreSettingsService } from './store-settings.service.js';
import { StoreRepository } from './store.repository.js';
import { StoresController } from './stores.controller.js';
import { StoresService } from './stores.service.js';
import { TeamController } from './team.controller.js';
import { TeamService } from './team.service.js';

/** The stores and who takes part in each one. */
@Module({
  imports: [IdentityModule, OutboxModule],
  controllers: [
    MeController,
    SignupController,
    StoresController,
    StoreSettingsController,
    PickupController,
    TeamController,
    InvitationsController,
    InvitationLinksController,
  ],
  providers: [
    StoresService,
    StoreSettingsService,
    StoreScheduleService,
    StorePublicationService,
    PickupService,
    MembershipsService,
    SignupService,
    TeamService,
    InvitationsService,
    InvitationAcceptanceService,
    InvitationRepository,
    StoreRepository,
    MembershipRepository,
  ],
  exports: [
    InvitationsService,
    StoresService,
    MembershipsService,
    StoreScheduleService,
    StorePublicationService,
    PickupService,
  ],
})
export class TenantsModule {}
