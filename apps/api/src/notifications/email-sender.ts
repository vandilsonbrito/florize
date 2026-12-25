export interface Email {
  to: string;
  subject: string;
  text: string;
}

/** The only way out for e-mails. An abstract class, so that it can be injected by its name. */
export abstract class EmailSender {
  abstract send(email: Email): Promise<void>;
}
