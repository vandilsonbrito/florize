import { z } from 'zod';
import { requiredText } from '../../shared/http/required-text.js';

const MAX_NAME = 60;
const MAX_FEE_CENTS = 99_999;

/** Read as its 8 numbers: as texts of the same length, they keep the order of the numbers. */
const cep = z
  .string({ error: 'INVALID_CEP' })
  .trim()
  .regex(/^\d{5}-?\d{3}$/, { error: 'INVALID_CEP', abort: true })
  .transform((value) => value.replace('-', ''));

const feeCents = z
  .int({ error: 'INVALID_FEE' })
  .min(0, 'INVALID_FEE')
  .max(MAX_FEE_CENTS, 'INVALID_FEE');

const fields = z.object({ name: requiredText(MAX_NAME), cepStart: cep, cepEnd: cep, feeCents });

const endsAtOrAfterStart = ({ cepStart, cepEnd }: { cepStart: string; cepEnd: string }) =>
  cepEnd >= cepStart;
const RANGE_REFUSAL = { path: ['cepEnd'], message: 'END_BEFORE_START' };

/** What the form of an area saves. Turning it on and off has a route of its own. */
export const updateAreaSchema = fields.refine(endsAtOrAfterStart, RANGE_REFUSAL);

/** A new area has its id chosen by the screen, so that sending it twice creates one. */
export const createAreaSchema = fields
  .extend({ id: z.uuid('INVALID').transform((value) => value.toLowerCase()) })
  .refine(endsAtOrAfterStart, RANGE_REFUSAL);

export const areaSwitchSchema = z.object({ isActive: z.boolean({ error: 'REQUIRED' }) });

export const cepQuerySchema = z.object({ cep });

export type CepQuery = z.infer<typeof cepQuerySchema>;
export type AreaSwitchInput = z.infer<typeof areaSwitchSchema>;
export type AreaInput = z.infer<typeof updateAreaSchema>;
export type NewAreaInput = z.infer<typeof createAreaSchema>;
