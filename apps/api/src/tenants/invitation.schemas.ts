import { z } from 'zod';
import { newAccountSchema } from '../identity/index.js';

export const inviteSchema = z.object({ email: newAccountSchema.shape.email });

export type InviteInput = z.infer<typeof inviteSchema>;
