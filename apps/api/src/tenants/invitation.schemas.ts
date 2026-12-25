import { z } from 'zod';
import { newAccountSchema } from '../identity/index.js';

export const inviteSchema = z.object({ email: newAccountSchema.shape.email });

export type InviteInput = z.infer<typeof inviteSchema>;

/** The e-mail is the one of the invitation: any other sent is dropped. */
export const invitedAccountSchema = newAccountSchema.pick({ name: true, password: true });

export type InvitedAccountInput = z.infer<typeof invitedAccountSchema>;
