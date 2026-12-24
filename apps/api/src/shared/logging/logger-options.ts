import { stdTimeFunctions, type LoggerOptions } from 'pino';

export type ProcessName = 'api' | 'worker';

// Class names only. NestJS sometimes sends the stack of an error in this field.
const IDENTIFIER = /^\w+$/;

/**
 * Keeps only what is known to be free of personal data. Anything else given to a logger is
 * dropped: other fields, error messages and the values interpolated into a message.
 */
export function createLoggerOptions(processName: ProcessName): LoggerOptions {
  return {
    base: { name: processName },
    timestamp: stdTimeFunctions.isoTime,
    formatters: {
      level: (label) => ({ level: label }),
      log: pickAllowedFields,
    },
    hooks: {
      logMethod(args, method) {
        const [first, second]: unknown[] = args;
        const fields = typeof first === 'object' && first !== null ? first : {};
        const message = typeof first === 'string' ? first : second;
        // Without a message, pino would use the one of the error.
        method.call(this, fields, typeof message === 'string' ? message : 'no message');
      },
    },
  };
}

function pickAllowedFields(fields: Record<string, unknown>): Record<string, unknown> {
  const { context, method, route, statusCode, durationMs } = fields;
  return {
    ...(typeof context === 'string' && IDENTIFIER.test(context) && { context }),
    // Filled in by the request log, which never passes on the address.
    ...(typeof method === 'string' && { method }),
    ...(typeof route === 'string' && { route }),
    ...(typeof statusCode === 'number' && { statusCode }),
    ...(typeof durationMs === 'number' && { durationMs }),
  };
}
