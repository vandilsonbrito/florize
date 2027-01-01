import { stdTimeFunctions, type LoggerOptions } from 'pino';
import { describeError } from './describe-error.js';

export type ProcessName = 'api' | 'worker';

// Class names only. NestJS sometimes sends the stack of an error in this field.
const IDENTIFIER = /^\w+$/;

// NestJS sometimes sends the stack of an error, which contains its message, as the text to log.
const HAS_STACK = /\n\s+at /;

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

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
        if (typeof message === 'string' && !HAS_STACK.test(message)) {
          method.call(this, fields, message);
        } else {
          // Without a message, pino would use the one of the error.
          const hasError = fields instanceof Error || 'err' in fields;
          method.call(this, fields, hasError ? 'unexpected error' : 'no message');
        }
      },
    },
  };
}

function pickAllowedFields(fields: Record<string, unknown>): Record<string, unknown> {
  const { context, method, route, statusCode, durationMs, failure } = fields;
  return {
    ...(typeof context === 'string' && IDENTIFIER.test(context) && { context }),
    ...('err' in fields && { err: describeError(fields.err) }),
    // Filled in by the request log, which never passes on the address.
    ...(typeof method === 'string' && { method }),
    ...(typeof route === 'string' && { route }),
    ...(typeof statusCode === 'number' && { statusCode }),
    ...(typeof durationMs === 'number' && { durationMs }),
    // The kind of a failure, a single word of the code.
    ...(typeof failure === 'string' && IDENTIFIER.test(failure) && { failure }),
    ...pickIds(fields),
  };
}

/** Any other text in these fields could be an e-mail or a name. */
function pickIds(fields: Record<string, unknown>): Record<string, unknown> {
  const { tenantId, userId, orderId, taskId, productId, photoId } = fields;
  return {
    ...(isUuid(tenantId) && { tenantId }),
    ...(isUuid(userId) && { userId }),
    ...(isUuid(orderId) && { orderId }),
    ...(isUuid(taskId) && { taskId }),
    ...(isUuid(productId) && { productId }),
    ...(isUuid(photoId) && { photoId }),
  };
}

function isUuid(value: unknown): boolean {
  return typeof value === 'string' && UUID.test(value);
}
