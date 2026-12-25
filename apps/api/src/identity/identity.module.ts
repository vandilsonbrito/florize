import { Module } from '@nestjs/common';
import { AccountRepository } from './account.repository.js';
import { AccountsService } from './accounts.service.js';
import { SessionController } from './session.controller.js';
import { SessionRepository } from './session.repository.js';
import { SessionsService } from './sessions.service.js';
import { SignInService } from './sign-in.service.js';

/** Accounts, passwords and sessions. */
@Module({
  controllers: [SessionController],
  providers: [
    AccountRepository,
    AccountsService,
    SessionRepository,
    SessionsService,
    SignInService,
  ],
  exports: [AccountsService, SessionsService, SignInService],
})
export class IdentityModule {}
