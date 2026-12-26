import { Inject, Injectable, Logger } from '@nestjs/common';
import { z } from 'zod';
import { ENV, type ApiEnv } from '../../shared/config/env.js';

const TIMEOUT_MS = 3_000;

/** What ViaCEP answers, with the status 200, to a CEP that it does not know. */
const unknownCepSchema = z.object({ erro: z.literal(['true', true]) });

const answerSchema = z.object({
  logradouro: z.string(),
  bairro: z.string(),
  localidade: z.string(),
  uf: z.string(),
});

export interface Address {
  street: string | null;
  neighborhood: string | null;
  city: string | null;
  state: string | null;
}

type Failure = 'timeout' | 'network' | 'status' | 'format' | 'unknown_cep';

/** Asks ViaCEP for the address of a CEP. It only suggests: a failure never stops an order. */
@Injectable()
export class ViaCep {
  private readonly log = new Logger(ViaCep.name);

  constructor(@Inject(ENV) private readonly env: ApiEnv) {}

  /** Takes the 8 digits of a CEP. */
  async find(cep: string): Promise<Address | null> {
    // It limits the body too, and not only the arrival of the answer.
    const signal = AbortSignal.timeout(TIMEOUT_MS);
    try {
      const response = await fetch(`${this.env.VIACEP_URL}/${cep}/json/`, { signal });
      if (!response.ok) return this.fail('status');
      return this.read(await response.json());
    } catch (error) {
      // The error is not written: its message or its cause may repeat the address, with the CEP.
      if (signal.aborted) return this.fail('timeout');
      return this.fail(error instanceof SyntaxError ? 'format' : 'network');
    }
  }

  private read(body: unknown): Address | null {
    if (unknownCepSchema.safeParse(body).success) return this.fail('unknown_cep');
    const answer = answerSchema.safeParse(body);
    if (!answer.success) return this.fail('format');

    const { logradouro, bairro, localidade, uf } = answer.data;
    return {
      street: logradouro || null,
      neighborhood: bairro || null,
      city: localidade || null,
      state: uf || null,
    };
  }

  private fail(failure: Failure): null {
    this.log.warn({ failure }, 'address lookup failed');
    return null;
  }
}
