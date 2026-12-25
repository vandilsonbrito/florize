import { ParseUUIDPipe } from '@nestjs/common';
import { NotFoundError } from '../errors/app-errors.js';

/** An id that is not one is answered like a missing record. */
export const idPipe = new ParseUUIDPipe({ exceptionFactory: () => new NotFoundError() });
