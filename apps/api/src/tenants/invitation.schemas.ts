import { z } from 'zod';
import { newAccountSchema, signInSchema } from '../identity/index.js';

export const inviteSchema = z.object({ email: newAccountSchema.shape.email });

export type InviteInput = z.infer<typeof inviteSchema>;

/** The e-mail is the one of the invitation: any other sent is dropped. */
export const invitedAccountSchema = newAccountSchema.pick({ name: true, password: true });

export type InvitedAccountInput = z.infer<typeof invitedAccountSchema>;

/** The password that the account already has: no rule of a new one applies. */
export const acceptanceSchema = signInSchema.pick({ password: true });

export type AcceptanceInput = z.infer<typeof acceptanceSchema>;
