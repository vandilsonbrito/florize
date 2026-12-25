import { Inject, Injectable } from '@nestjs/common';
import { ENV, type Env } from '../shared/config/env.js';
import { createLinkToken } from '../shared/links/link-token.js';
import type { TaskHandler } from '../shared/outbox/outbox-runner.js';
import { InvitationsService, type InvitationEmail } from '../tenants/index.js';
import { EmailSender } from './email-sender.js';

// Spaces, line breaks and control characters, some of which also break a line.
const BLANKS = /[\s\p{Cc}]+/gu;
// Such as U+202E, which shows what comes after it from right to left.
const DIRECTION_CONTROLS = /\p{Bidi_Control}/gu;

/**
 * People choose these names: a line break in one would let them write lines of the e-mail, and a
 * direction control would turn around how the rest of the line is read.
 */
const inOneLine = (name: string) =>
  name.replace(DIRECTION_CONTROLS, '').replace(BLANKS, ' ').trim();

function writeEmail({ inviterName, storeName }: InvitationEmail, link: string) {
  const inviter = inOneLine(inviterName);
  const store = inOneLine(storeName);
  const [firstName] = inviter.split(' ');
  return {
    subject: `${firstName} convidou você para a ${store}`,
    text: `${inviter} convidou você para a equipe da loja ${store} no Florize.

Para aceitar, abra este link:
${link}

O link vale por 7 dias. Se você não esperava este convite, ignore este e-mail.
`,
  };
}

@Injectable()
export class InvitationEmailTask implements TaskHandler {
  constructor(
    @Inject(ENV) private readonly env: Env,
    private readonly invitations: InvitationsService,
    private readonly sender: EmailSender,
  ) {}

  async run({ recordId, tenantId }: Parameters<TaskHandler['run']>[0]): Promise<void> {
    // The task of an invitation always has its store.
    const invitation = await this.invitations.findEmail(tenantId!, recordId);
    // Accepted, cancelled, replaced or expired since then: there is nothing to send.
    if (!invitation) return;

    const token = createLinkToken(this.env.LINK_TOKEN_SECRET, 'invitation', recordId);
    // The first address of the web is the official one.
    const link = `${this.env.WEB_ORIGIN[0]}/convite/${token}`;
    await this.sender.send({ to: invitation.email, ...writeEmail(invitation, link) });
  }
}
