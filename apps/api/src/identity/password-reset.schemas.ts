import { z } from 'zod';
import { emailText } from './session.schemas.js';

/** Unlike the sign in, a malformed e-mail is refused, so that the person can correct it. */
export const passwordResetSchema = z.object({ email: emailText.pipe(z.email('INVALID_EMAIL')) });

export type PasswordResetInput = z.infer<typeof passwordResetSchema>;
