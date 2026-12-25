import { Module } from '@nestjs/common';
import { AccountRepository } from './account.repository.js';
import { AccountsService } from './accounts.service.js';
import { OutboxModule } from '../shared/outbox/outbox.module.js';
import { PasswordResetLinksController } from './password-reset-links.controller.js';
import { PasswordResetRepository } from './password-reset.repository.js';
import { PasswordResetsController } from './password-resets.controller.js';
import { PasswordResetsService } from './password-resets.service.js';
import { SessionController } from './session.controller.js';
import { SessionRepository } from './session.repository.js';
import { SessionsService } from './sessions.service.js';
import { SignInService } from './sign-in.service.js';

/** Accounts, passwords and sessions. */
@Module({
  imports: [OutboxModule],
  controllers: [SessionController, PasswordResetsController, PasswordResetLinksController],
  providers: [
    AccountRepository,
    AccountsService,
    PasswordResetRepository,
    PasswordResetsService,
    SessionRepository,
    SessionsService,
    SignInService,
  ],
  exports: [AccountsService, PasswordResetsService, SessionsService, SignInService],
})
export class IdentityModule {}
