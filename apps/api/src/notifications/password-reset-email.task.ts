import { Inject, Injectable } from '@nestjs/common';
import { PasswordResetsService } from '../identity/index.js';
import { ENV, type Env } from '../shared/config/env.js';
import { createLinkToken } from '../shared/links/link-token.js';
import type { TaskHandler } from '../shared/outbox/outbox-runner.js';
import { EmailSender } from './email-sender.js';

const SUBJECT = 'Crie uma senha nova no Florize';

const writeText = (link: string) => `Recebemos um pedido para trocar a senha da sua conta.

Para criar uma senha nova, abra este link:
${link}

O link vale por 1 hora e só funciona uma vez. Se você não fez o pedido, ignore este e-mail: sua senha continua a mesma.
`;

@Injectable()
export class PasswordResetEmailTask implements TaskHandler {
  constructor(
    @Inject(ENV) private readonly env: Env,
    private readonly passwordResets: PasswordResetsService,
    private readonly sender: EmailSender,
  ) {}

  async run({ recordId }: Parameters<TaskHandler['run']>[0]): Promise<void> {
    const account = await this.passwordResets.findEmail(recordId);
    // Used, replaced or expired since the request: there is nothing to send.
    if (!account) return;

    const token = createLinkToken(this.env.LINK_TOKEN_SECRET, 'password_reset', recordId);
    // The first address of the web is the official one.
    const link = `${this.env.WEB_ORIGIN[0]}/recuperar-senha/${token}`;
    await this.sender.send({ to: account.email, subject: SUBJECT, text: writeText(link) });
  }
}
