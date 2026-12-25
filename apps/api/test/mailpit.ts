import { GenericContainer } from 'testcontainers';

// The same image as the local environment.
const IMAGE = 'axllent/mailpit:v1.35.1';
const SMTP_PORT = 1025;
const HTTP_PORT = 8025;

interface Address {
  Address: string;
}

export interface ReceivedEmail {
  from: string;
  to: string[];
  subject: string;
  text: string;
  headers: Record<string, string[]>;
}

export interface TestMailpit {
  smtpUrl: string;
  /** From the oldest to the newest. */
  emails(): Promise<ReceivedEmail[]>;
  clear(): Promise<void>;
  stop(): Promise<void>;
}

/** Starts a disposable Mailpit, which receives e-mails and sends none. */
export async function startMailpit(): Promise<TestMailpit> {
  const container = await new GenericContainer(IMAGE)
    .withExposedPorts(SMTP_PORT, HTTP_PORT)
    .start();
  const api = `http://${container.getHost()}:${container.getMappedPort(HTTP_PORT)}/api/v1`;
  const read = async <T>(path: string) => (await (await fetch(`${api}${path}`)).json()) as T;

  const readEmail = async (id: string): Promise<ReceivedEmail> => {
    const message = await read<{ From: Address; To: Address[]; Subject: string; Text: string }>(
      `/message/${id}`,
    );
    return {
      from: message.From.Address,
      to: message.To.map(({ Address }) => Address),
      subject: message.Subject,
      text: message.Text,
      headers: await read(`/message/${id}/headers`),
    };
  };

  return {
    smtpUrl: `smtp://${container.getHost()}:${container.getMappedPort(SMTP_PORT)}`,
    async emails() {
      const { messages } = await read<{ messages: { ID: string }[] }>('/messages');
      // The newest comes first there.
      return Promise.all(messages.reverse().map(({ ID }) => readEmail(ID)));
    },
    async clear() {
      await fetch(`${api}/messages`, { method: 'DELETE' });
    },
    async stop() {
      await container.stop();
    },
  };
}
