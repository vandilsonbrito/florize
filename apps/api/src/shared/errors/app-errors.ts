/** The web turns `code` into the text shown below the field, so it never changes. */
export interface FieldError {
  path: string;
  code: string;
}

interface ErrorExtras {
  fields?: FieldError[];
  /** What the screen needs to show, such as the current total of the order. */
  details?: Record<string, unknown>;
}

/**
 * An outcome that the rules already foresee. It does not mention HTTP because the worker follows
 * the same rules: the error filter chooses the status.
 */
export abstract class AppError extends Error {
  readonly fields?: FieldError[];
  readonly details?: Record<string, unknown>;

  constructor(
    readonly code: string,
    message: string,
    { fields, details }: ErrorExtras = {},
  ) {
    super(message);
    this.fields = fields;
    this.details = details;
  }
}

export class ValidationError extends AppError {
  constructor(fields: FieldError[]) {
    super('VALIDATION_FAILED', 'Invalid fields', { fields });
  }
}

/** Well formed, but it cannot be done as sent. */
export class UnprocessableError extends AppError {
  constructor(code: string) {
    super(code, 'Cannot be processed');
  }
}

/** The request lacks what is needed to understand it at all. */
export class BadRequestError extends AppError {
  constructor(code = 'BAD_REQUEST') {
    super(code, 'Bad request');
  }
}

export class UnauthenticatedError extends AppError {
  constructor(code = 'UNAUTHENTICATED') {
    super(code, 'Not authenticated');
  }
}

export class ForbiddenError extends AppError {
  constructor(code = 'FORBIDDEN') {
    super(code, 'Not allowed');
  }
}

/** Always the same: the answer must not tell a resource of another store from a missing one. */
export class NotFoundError extends AppError {
  constructor() {
    super('NOT_FOUND', 'Not found');
  }
}

/** The request is valid, but the current state does not allow it. */
export class ConflictError extends AppError {
  constructor(
    code: string,
    {
      message = 'Conflict with the current state',
      ...extras
    }: ErrorExtras & { message?: string } = {},
  ) {
    super(code, message, extras);
  }
}

export class TooManyAttemptsError extends AppError {
  constructor(readonly retryAfterSeconds: number) {
    super('TOO_MANY_ATTEMPTS', 'Too many attempts');
  }
}

/** Something that the api depends on is not answering. */
export class UnavailableError extends AppError {
  constructor(code = 'SERVICE_UNAVAILABLE') {
    super(code, 'Service unavailable');
  }
}
