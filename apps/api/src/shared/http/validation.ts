import { StandardSchemaValidationPipe } from '@nestjs/common';
import { ValidationError } from '../errors/app-errors.js';

/** A schema gives each rule a code as its message: `z.string().min(10, 'TOO_SHORT')`. */
const ERROR_CODE = /^[A-Z][A-Z0-9_]*$/;

/** Refuses a request with every invalid field at once. A field outside the schema is dropped. */
export function createValidationPipe(): StandardSchemaValidationPipe {
  return new StandardSchemaValidationPipe({
    exceptionFactory: (issues) =>
      new ValidationError(
        issues.map(({ path = [], message }) => ({
          path: path.map((part) => String(typeof part === 'object' ? part.key : part)).join('.'),
          // Without a code of ours, the message is a sentence of the library.
          code: ERROR_CODE.test(message) ? message : 'INVALID',
        })),
      ),
  });
}
