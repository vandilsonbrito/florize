import { Injectable, Logger } from '@nestjs/common';
import {
  AccountsService,
  hashPassword,
  SessionsService,
  SignInService,
} from '../identity/index.js';
import { getViolatedConstraint } from '../shared/database/database-errors.js';
import { DatabaseService, type Transaction } from '../shared/database/database.service.js';
import { ConflictError, NotFoundError } from '../shared/errors/app-errors.js';
import { hashLinkToken } from '../shared/links/link-token.js';
import { InvitationRepository, type ValidInvitation } from './invitation.repository.js';
import { MembershipsService } from './memberships.service.js';

export interface InvitationPage {
  status: 'new_account' | 'existing_account' | 'other_store';
  inviterName: string;
  storeName: string;
  email: string;
}

@Injectable()
export class InvitationAcceptanceService {
  private readonly log = new Logger(InvitationAcceptanceService.name);

  constructor(
    private readonly database: DatabaseService,
    private readonly accounts: AccountsService,
    private readonly memberships: MembershipsService,
    private readonly invitations: InvitationRepository,
    private readonly sessions: SessionsService,
    private readonly signIn: SignInService,
  ) {}

  /** What the page of the link shows. It only reads: opening does not use the invitation. */
  async open(token: string): Promise<InvitationPage> {
    const { tenantId, email, invitedBy } = await this.findByToken(token);
    const [status, inviterName, { name: storeName }] = await Promise.all([
      this.findStatus(tenantId, email),
      this.accounts.findName(invitedBy),
      this.memberships.findStore(tenantId),
    ]);
    const [firstName] = inviterName.split(' ');
    return { status, inviterName: firstName!, storeName, email };
  }

  /** Creates the account with the e-mail of the invitation, joins the store and signs in. */
  async acceptWithNewAccount(
    token: string,
    { name, password }: { name: string; password: string },
  ): Promise<{ token: string }> {
    const invitation = await this.findByToken(token);
    // Slow on purpose, so it is done before the transaction begins.
    const passwordHash = await hashPassword(password);
    const account = { name, email: invitation.email, passwordHash };
    try {
      const session = await this.database.inTransaction(async (tx) => {
        // First, so that the database chooses between this and a cancellation at the same time.
        await this.markAccepted(tx, invitation);
        const { id: userId } = await this.accounts.create(tx, account);
        await this.memberships.join(tx, invitation.tenantId, userId);
        return this.sessions.open(tx, userId);
      });
      this.log.log({ tenantId: invitation.tenantId }, 'invitation accepted');
      return session;
    } catch (error) {
      // The account was created after the page was opened.
      if (getViolatedConstraint(error) !== 'users_email_key') throw error;
      throw new ConflictError('EMAIL_TAKEN');
    }
  }

  /**
   * The person signs in with the password they have, under the same limit of attempts, and joins
   * the store in the transaction that opens the session.
   */
  async acceptWithAccount(
    token: string,
    { password, ip }: { password: string; ip: string },
  ): Promise<{ token: string }> {
    const invitation = await this.findByToken(token);
    const { tenantId, email } = invitation;
    // Before the password, so that no attempt is spent on what would be refused anyway.
    if ((await this.findStatus(tenantId, email)) === 'other_store') {
      throw new ConflictError('ALREADY_HAS_STORE');
    }
    try {
      const session = await this.signIn.signIn({ email, password, ip }, async (tx, userId) => {
        await this.markAccepted(tx, invitation);
        await this.memberships.join(tx, tenantId, userId);
      });
      this.log.log({ tenantId }, 'invitation accepted');
      return session;
    } catch (error) {
      // Another store took the person at the same time: the invitation stays open.
      if (getViolatedConstraint(error) !== 'memberships_one_active_idx') throw error;
      throw new ConflictError('ALREADY_HAS_STORE');
    }
  }

  private async markAccepted(tx: Transaction, invitation: ValidInvitation): Promise<void> {
    const ending = { acceptedAt: new Date() };
    if (!(await this.invitations.end(tx, invitation, ending))) throw new NotFoundError();
  }

  /** The same error for every link that does not work. */
  private async findByToken(token: string): Promise<ValidInvitation> {
    const hash = hashLinkToken(token);
    const invitation = await this.invitations.findByTokenHash(this.database, hash, new Date());
    if (!invitation) throw new NotFoundError();
    return invitation;
  }

  private async findStatus(tenantId: string, email: string): Promise<InvitationPage['status']> {
    const userId = await this.accounts.findIdByEmail(email);
    if (!userId) return 'new_account';
    const membership = await this.memberships.findActive(userId);
    return membership && membership.tenantId !== tenantId ? 'other_store' : 'existing_account';
  }
}
