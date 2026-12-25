import { createServer, type AddressInfo, type Server, type Socket } from 'node:net';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { SmtpEmailSender } from '../src/notifications/smtp-email-sender.js';
import { createLogger } from '../src/shared/logging/logger.js';
import { startMailpit, type TestMailpit } from './mailpit.js';

const FROM = 'nao-responda@florize.local';
const TO = 'andre@example.com';
const EMAIL = {
  to: TO,
  subject: 'Marina convidou você para a Floricultura Açucena',
  text: 'Para aceitar, abra este link:\nhttp://localhost:3000/convite/abc\n\nAté já.',
};

describe('e-mail over smtp', () => {
  let mailpit: TestMailpit;
  let server: Server | undefined;
  const sockets: Socket[] = [];

  beforeAll(async () => {
    mailpit = await startMailpit();
  });

  beforeEach(async () => {
    await mailpit.clear();
  });

  afterEach(() => {
    sockets.splice(0).forEach((socket) => socket.destroy());
    server?.close();
  });

  afterAll(async () => {
    await mailpit?.stop();
  });

  const createSender = (smtpUrl: string) =>
    new SmtpEmailSender({ SMTP_URL: smtpUrl, EMAIL_FROM: FROM });

  /** A server of the test, which answers each line as it is told to. */
  async function serve(greet: string, answer: (line: string) => string): Promise<string> {
    server = createServer((socket) => {
      sockets.push(socket);
      socket.write(greet);
      socket.on('data', (data) => socket.write(answer(data.toString())));
    });
    await new Promise<void>((resolve) => server!.listen(0, '127.0.0.1', resolve));
    return `smtp://127.0.0.1:${(server.address() as AddressInfo).port}`;
  }

  it('TEAM-13 delivers the sender, the subject and the text with their accents', async () => {
    await createSender(mailpit.smtpUrl).send(EMAIL);

    const [received, ...others] = await mailpit.emails();
    expect(others).toEqual([]);
    expect(received).toMatchObject({ from: FROM, to: [TO], subject: EMAIL.subject });
    expect(received!.text.replaceAll('\r\n', '\n').trimEnd()).toBe(EMAIL.text);
  });

  it('TEAM-14 gives up after 8 seconds on a server that does not answer', async () => {
    const url = await serve('', () => '');
    const start = performance.now();

    await expect(createSender(url).send(EMAIL)).rejects.toThrow();

    const elapsed = performance.now() - start;
    expect(elapsed).toBeGreaterThan(7_900);
    expect(elapsed).toBeLessThan(9_500);
  });

  it('TEAM-13 does not let a line break in the subject create a header', async () => {
    await createSender(mailpit.smtpUrl).send({
      ...EMAIL,
      subject: 'Loja\r\nBcc: intruso@example.com\r\nX-Injected: yes',
    });

    const [received] = await mailpit.emails();
    expect(received!.headers).not.toHaveProperty('Bcc');
    expect(received!.headers).not.toHaveProperty('X-Injected');
    expect(received!.to).toEqual([TO]);
  });

  it('TEAM-70 keeps out of the log the address that an error of the server repeats', async () => {
    const url = await serve('220 test\r\n', (line) =>
      line.startsWith('RCPT') ? `550 5.1.1 <${TO}> unknown user\r\n` : '250 ok\r\n',
    );
    const lines: string[] = [];
    const logger = createLogger('worker', { write: (line) => lines.push(line) });

    const error = await createSender(url)
      .send(EMAIL)
      .then(
        () => undefined,
        (failure: Error) => failure,
      );
    logger.warn({ err: error }, 'task failed');

    // Without this the test would prove nothing.
    expect(error!.message).toContain(TO);
    expect(lines.join('')).toContain('task failed');
    expect(lines.join('')).not.toContain(TO);
  });
});
