import { Injectable } from '@nestjs/common';
import { ViaCep, type Address } from '../infrastructure/viacep.js';
import { DeliveryLookup } from './delivery-lookup.js';

/** The address of a CEP that the store delivers to, to spare the customer from typing it. */
@Injectable()
export class AddressLookup {
  constructor(
    private readonly delivery: DeliveryLookup,
    private readonly viaCep: ViaCep,
  ) {}

  async execute(tenantId: string, cep: string): Promise<{ address: Address | null }> {
    // The transaction ends here: a slow ViaCEP never holds a connection of the database.
    const { isServed } = await this.delivery.byCep(tenantId, cep);
    return { address: isServed ? await this.viaCep.find(cep) : null };
  }
}
