import { randomUUID } from 'node:crypto';
import { Inject, Injectable, Logger } from '@nestjs/common';
import { AccountsService, normalizeEmail } from '../identity/index.js';
import { ENV, type Env } from '../shared/config/env.js';
import { getViolatedConstraint } from '../shared/database/database-errors.js';
import { DatabaseService, type Transaction } from '../shared/database/database.service.js';
import { ConflictError, NotFoundError } from '../shared/errors/app-errors.js';
import type { Page, PageQuery } from '../shared/http/pagination.js';
import { createLinkToken, hashLinkToken } from '../shared/links/link-token.js';
import { OutboxService } from '../shared/outbox/outbox.service.js';
import { InvitationRepository, type InvitationSummary } from './invitation.repository.js';
import { MembershipsService } from './memberships.service.js';

const INVITATION_LIFETIME_MS = 7 * 24 * 60 * 60 * 1_000;

export interface NewInvite {
  tenantId: string;
  email: string;
  invitedBy: string;
}

export interface InvitationEmail {
  email: string;
  inviterName: string;
  storeName: string;
}

@Injectable()
export class InvitationsService {
  private readonly log = new Logger(InvitationsService.name);

  constructor(
    @Inject(ENV) private readonly env: Env,
    private readonly database: DatabaseService,
    private readonly accounts: AccountsService,
    private readonly memberships: MembershipsService,
    private readonly invitations: InvitationRepository,
    private readonly outbox: OutboxService,
  ) {}

  /** The answer is the same whatever else the e-mail has outside this store. */
  async invite({ email, ...invite }: NewInvite): Promise<InvitationSummary> {
    const address = normalizeEmail(email);
    await this.refuseIfInTeam(invite.tenantId, address);
    try {
      const invitation = await this.database.inTransaction(async (tx) => {
        const now = new Date();
        await this.invitations.replaceExpired(tx, { ...invite, email: address }, now);
        return this.create(tx, { ...invite, email: address }, now);
      });
      this.recordCreated(invite.tenantId, invite.invitedBy);
      return invitation;
    } catch (error) {
      // The database decides, so that two requests at the same time create one invitation.
      if (getViolatedConstraint(error) !== 'invitations_one_open_idx') throw error;
      const fields = [{ path: 'email', code: 'INVITATION_OPEN' }];
      throw new ConflictError('INVITATION_OPEN', { fields });
    }
  }

  /** A new invitation, with a new link: the previous one stops working. */
  async resend(
    key: { tenantId: string; id: string },
    invitedBy: string,
  ): Promise<InvitationSummary> {
    const resent = await this.database.inTransaction(async (tx) => {
      const invitation = await this.invitations.find(tx, key);
      if (!invitation) throw new NotFoundError();
      const now = new Date();
      const isReplaced = await this.invitations.end(tx, key, { replacedAt: now });
      if (!isReplaced) throw new ConflictError('INVITATION_CHANGED');
      const { tenantId } = key;
      return this.create(tx, { tenantId, email: invitation.email, invitedBy }, now);
    });
    this.recordCreated(key.tenantId, invitedBy);
    return resent;
  }

  async cancel(key: { tenantId: string; id: string }): Promise<void> {
    const cancelledAt = new Date();
    if (await this.invitations.end(this.database, key, { cancelledAt })) return;
    // Nothing was open: tells apart a repetition from an acceptance or a resend.
    const invitation = await this.invitations.find(this.database, key);
    if (!invitation) throw new NotFoundError();
    if (!invitation.cancelledAt) throw new ConflictError('INVITATION_CHANGED');
  }

  async list(tenantId: string, query: PageQuery): Promise<Page<InvitationSummary>> {
    const now = new Date();
    const [items, totalItems] = await Promise.all([
      this.invitations.listValid(this.database, tenantId, now, query),
      this.invitations.countValid(this.database, tenantId, now),
    ]);
    return { items, ...query, totalItems };
  }

  /** What the e-mail of an invitation says, or `null` if it no longer works. */
  async findEmail(tenantId: string, id: string): Promise<InvitationEmail | null> {
    const key = { tenantId, id };
    const invitation = await this.invitations.findValid(this.database, key, new Date());
    if (!invitation) return null;
    const [inviterName, { name: storeName }] = await Promise.all([
      this.accounts.findName(invitation.invitedBy),
      this.memberships.findStore(tenantId),
    ]);
    return { email: invitation.email, inviterName, storeName };
  }

  private async refuseIfInTeam(tenantId: string, email: string): Promise<void> {
    const userId = await this.accounts.findIdByEmail(email);
    if (!userId) return;
    const membership = await this.memberships.findActive(userId);
    if (membership?.tenantId !== tenantId) return;
    const fields = [{ path: 'email', code: 'ALREADY_IN_TEAM' }];
    throw new ConflictError('ALREADY_IN_TEAM', { fields });
  }

  /** The invitation and its e-mail task, in the transaction of the caller. */
  private async create(tx: Transaction, invite: NewInvite, now: Date): Promise<InvitationSummary> {
    // Chosen here because the hash depends on it, and both are saved together.
    const id = randomUUID();
    const token = createLinkToken(this.env.LINK_TOKEN_SECRET, 'invitation', id);
    await this.invitations.create(tx, {
      ...invite,
      id,
      tokenHash: hashLinkToken(token),
      createdAt: now,
      expiresAt: new Date(now.getTime() + INVITATION_LIFETIME_MS),
    });
    const { tenantId, email } = invite;
    await this.outbox.add(tx, { type: 'invitation.email', recordId: id, tenantId });
    return { id, email };
  }

  /** Only after the commit: a transaction undone leaves no invitation to tell of. */
  private recordCreated(tenantId: string, userId: string): void {
    this.log.log({ tenantId, userId }, 'invitation created');
  }
}
