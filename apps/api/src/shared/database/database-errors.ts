import { Prisma } from '../../generated/prisma/client.js';

/** What the driver of PostgreSQL found, below the error of Prisma. */
interface DriverCause {
  kind?: string;
  originalCode?: string;
  originalMessage?: string;
}

// The same failure has another sign in a query, in manual SQL, in a transaction and while waiting
// for a connection.
const UNAVAILABLE_CODES = [
  'P1001', // Prisma could not connect.
  'P1017', // Prisma lost the connection.
  'DatabaseNotReachable',
  'ConnectionClosed',
  'ECONNREFUSED',
  'ECONNRESET', // The connection was cut.
  'EPIPE', // The same, noticed when writing to it.
  '57P01', // PostgreSQL is stopping.
  '57P03', // PostgreSQL is starting.
];
const UNAVAILABLE_MESSAGE =
  /Query read timeout|timeout exceeded when trying to connect|Connection terminated|Unable to start a transaction in the given time/;

const VIOLATED_CONSTRAINT = /violates [a-z ]+ constraint "([^"]+)"/;

/** Tells a database that does not answer from a query that it refused. */
export function isDatabaseUnavailable(error: unknown): boolean {
  if (!(error instanceof Error)) return false;
  const { code } = error as { code?: unknown };
  const { kind, originalCode } = getDriverCause(error);
  return (
    [code, kind, originalCode].some((sign) => UNAVAILABLE_CODES.includes(String(sign))) ||
    UNAVAILABLE_MESSAGE.test(error.message)
  );
}

/**
 * The name of the constraint that refused a write, such as `users_email_key`. It comes from the
 * message of PostgreSQL because Prisma gives a name only to some kinds of constraint.
 */
export function getViolatedConstraint(error: unknown): string | undefined {
  return VIOLATED_CONSTRAINT.exec(getDriverCause(error).originalMessage ?? '')?.[1];
}

function getDriverCause(error: unknown): DriverCause {
  if (!(error instanceof Prisma.PrismaClientKnownRequestError)) return {};
  const meta = error.meta as { driverAdapterError?: { cause?: DriverCause } } | undefined;
  return meta?.driverAdapterError?.cause ?? {};
}
