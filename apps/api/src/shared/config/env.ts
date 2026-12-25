import { z } from 'zod';

const envSchema = z.object({
  DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }).refine(isUsableDatabaseUrl),
  PORT: z.coerce.number().int().min(1).max(65_535).default(3001),
  // Closed to the network by default. The image of the api opens it inside the containers.
  LISTEN_ADDRESS: z.ipv4().default('127.0.0.1'),
  // The first one is the official address of the web.
  WEB_ORIGIN: z
    .string()
    .default('http://localhost:3000,http://127.0.0.1:3000')
    .transform((value) => value.split(','))
    .pipe(z.array(z.string().refine(isWebOrigin))),
});

export type Env = z.infer<typeof envSchema>;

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

export function loadEnv(source: NodeJS.ProcessEnv): Env {
  const result = envSchema.safeParse(source);
  if (result.success) return result.data;

  throw new InvalidEnvError([
    ...new Set(result.error.issues.map((issue) => String(issue.path[0]))),
  ]);
}
