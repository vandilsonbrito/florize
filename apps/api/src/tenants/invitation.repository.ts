import { Injectable } from '@nestjs/common';
import type { Transaction } from '../shared/database/database.service.js';
import { toSkipTake, type PageQuery } from '../shared/http/pagination.js';

export interface NewInvitation {
  id: string;
  tenantId: string;
  email: string;
  invitedBy: string;
  tokenHash: Uint8Array<ArrayBuffer>;
  createdAt: Date;
  expiresAt: Date;
}

export interface InvitationSummary {
  id: string;
  email: string;
}

/** Neither accepted, cancelled nor replaced by a resend. */
const OPEN = { acceptedAt: null, cancelledAt: null, replacedAt: null };

/** `invitations` has no row-level security: the `tenantId` of each query keeps the stores apart. */
@Injectable()
export class InvitationRepository {
  async create({ client }: Transaction, data: NewInvitation): Promise<void> {
    await client.invitation.create({ data, select: { id: true } });
  }

  /** An expired one still holds the place of the only open invitation of the e-mail. */
  async replaceExpired(
    { client }: Transaction,
    { tenantId, email }: Pick<NewInvitation, 'tenantId' | 'email'>,
    now: Date,
  ): Promise<void> {
    await client.invitation.updateMany({
      where: { tenantId, email, ...OPEN, expiresAt: { lte: now } },
      data: { replacedAt: now },
    });
  }

  /** Open and not expired, the oldest first. */
  listValid(
    { client }: Transaction,
    tenantId: string,
    now: Date,
    query: PageQuery,
  ): Promise<InvitationSummary[]> {
    return client.invitation.findMany({
      where: { tenantId, ...OPEN, expiresAt: { gt: now } },
      select: { id: true, email: true },
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      ...toSkipTake(query),
    });
  }

  countValid({ client }: Transaction, tenantId: string, now: Date): Promise<number> {
    return client.invitation.count({ where: { tenantId, ...OPEN, expiresAt: { gt: now } } });
  }

  findValid(
    { client }: Transaction,
    { tenantId, id }: { tenantId: string; id: string },
    now: Date,
  ): Promise<{ email: string; invitedBy: string } | null> {
    return client.invitation.findFirst({
      where: { id, tenantId, ...OPEN, expiresAt: { gt: now } },
      select: { email: true, invitedBy: true },
    });
  }
}
