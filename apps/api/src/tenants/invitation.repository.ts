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

export interface ValidInvitation {
  id: string;
  tenantId: string;
  email: string;
  invitedBy: string;
}

/** Neither accepted, cancelled nor replaced by a resend. */
const OPEN = { acceptedAt: null, cancelledAt: null, replacedAt: null };

/** `invitations` has no row-level security: the `tenantId` of each query keeps the stores apart. */
@Injectable()
export class InvitationRepository {
  async create({ client }: Transaction, data: NewInvitation): Promise<void> {
    await client.invitation.create({ data, select: { id: true } });
  }

  find(
    { client }: Transaction,
    { tenantId, id }: { tenantId: string; id: string },
  ): Promise<{ email: string; cancelledAt: Date | null } | null> {
    return client.invitation.findFirst({
      where: { id, tenantId },
      select: { email: true, cancelledAt: true },
    });
  }

  /**
   * Ends an open invitation, and tells whether it did. The condition makes the database choose
   * between an acceptance, a cancellation and a resend that arrive together.
   */
  async end(
    { client }: Transaction,
    { tenantId, id }: { tenantId: string; id: string },
    ending: { acceptedAt: Date } | { cancelledAt: Date } | { replacedAt: Date },
  ): Promise<boolean> {
    // Any open one can be cancelled. To be accepted or replaced, it must not have expired.
    const [end] = Object.values<Date>(ending);
    const expiresAt = 'cancelledAt' in ending ? undefined : { gt: end };
    const { count } = await client.invitation.updateMany({
      where: { id, tenantId, ...OPEN, expiresAt },
      data: ending,
    });
    return count === 1;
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

  /** The only query without a store: the link is how the store is known. */
  findByTokenHash(
    { client }: Transaction,
    tokenHash: Uint8Array<ArrayBuffer>,
    now: Date,
  ): Promise<ValidInvitation | null> {
    return client.invitation.findUnique({
      where: { tokenHash, ...OPEN, expiresAt: { gt: now } },
      select: { id: true, tenantId: true, email: true, invitedBy: true },
    });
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
