import { z } from 'zod';

// What the two processes need.
const envSchema = z.object({
  DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }).refine(isUsableDatabaseUrl),
  PORT: z.coerce.number().int().min(1).max(65_535).default(3001),
  // Closed to the network by default. The image of the api opens it inside the containers.
  LISTEN_ADDRESS: z.ipv4().default('127.0.0.1'),
  // Signs the links sent by e-mail, the same in the api and in the worker. No default on purpose.
  LINK_TOKEN_SECRET: z.string().min(32),
  // No default: nothing may simulate payments unless somebody asks for it.
  PAYMENT_PROVIDER: z.enum(['simulated']),
  // The first one is the official address of the web.
  WEB_ORIGIN: z
    .string()
    .default('http://localhost:3000,http://127.0.0.1:3000')
    .transform((value) => value.split(','))
    .pipe(z.array(z.string().refine(isWebOrigin))),
});

// Only the api reaches the photo storage, so the worker never gets its variables. The credentials
// are not here: the library of AWS reads them by their standard names.
const apiEnvSchema = envSchema.extend({
  S3_BUCKET: z.string().min(1),
  S3_REGION: z.string().min(1),
  // Only for a storage of our own: how the api reaches it, and how the browser does.
  S3_ENDPOINT: z.url({ protocol: /^https?$/ }).optional(),
  S3_PUBLIC_ENDPOINT: z.url({ protocol: /^https?$/ }).optional(),
  // Suggests the address of a CEP. Changed only to reach a fake one.
  VIACEP_URL: z.url({ protocol: /^https?$/ }).default('https://viacep.com.br/ws'),
});

// Only the worker sends e-mails, so the api never gets the password of the service.
const workerEnvSchema = envSchema.extend({
  SMTP_URL: z.url({ protocol: /^smtps?$/ }),
  EMAIL_FROM: z.email(),
  OUTBOX_MAX_ATTEMPTS: z.coerce.number().int().min(1).default(10),
  OUTBOX_RETRY_BASE_SECONDS: z.coerce.number().positive().default(30),
});

export type Env = z.infer<typeof envSchema>;
export type ApiEnv = z.infer<typeof apiEnvSchema>;
export type WorkerEnv = z.infer<typeof workerEnvSchema>;

/** Injection token for the validated environment. */
export const ENV = Symbol('ENV');

/** Carries only variable names: the values may be secrets and end up in the logs. */
export class InvalidEnvError extends Error {
  constructor(readonly variables: string[]) {
    super(`Invalid environment variables: ${variables.join(', ')}`);
    this.name = 'InvalidEnvError';
  }
}

function isUsableDatabaseUrl(value: string): boolean {
  const url = URL.parse(value);
  return (
    url !== null &&
    url.hostname !== '' &&
    url.pathname.length > 1 &&
    // They would replace the options of DatabaseService, which set the time zone to UTC.
    !url.searchParams.has('options')
  );
}

/** Written as a browser writes it in the `Origin` header, or no request would ever match. */
function isWebOrigin(value: string): boolean {
  return /^https?:/.test(value) && URL.parse(value)?.origin === value;
}

export function loadEnv(source: NodeJS.ProcessEnv): ApiEnv {
  return load(apiEnvSchema, source);
}

export function loadWorkerEnv(source: NodeJS.ProcessEnv): WorkerEnv {
  return load(workerEnvSchema, source);
}

function load<T>(schema: z.ZodType<T>, source: NodeJS.ProcessEnv): T {
  const result = schema.safeParse(source);
  if (result.success) return result.data;

  throw new InvalidEnvError([
    ...new Set(result.error.issues.map((issue) => String(issue.path[0]))),
  ]);
}
