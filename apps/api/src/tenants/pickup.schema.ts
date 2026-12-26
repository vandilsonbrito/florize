import { z } from 'zod';

export const pickupSwitchSchema = z.object({ isEnabled: z.boolean({ error: 'REQUIRED' }) });

export type PickupSwitchInput = z.infer<typeof pickupSwitchSchema>;
