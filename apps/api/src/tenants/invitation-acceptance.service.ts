import { Injectable } from '@nestjs/common';
import { AccountsService } from '../identity/index.js';
import { DatabaseService } from '../shared/database/database.service.js';
import { NotFoundError } from '../shared/errors/app-errors.js';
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
  constructor(
    private readonly database: DatabaseService,
    private readonly accounts: AccountsService,
    private readonly memberships: MembershipsService,
    private readonly invitations: InvitationRepository,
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
