import { Module } from '@nestjs/common';
import { PaymentProvider } from './domain/payment-provider.js';
import { SimulatedPaymentProvider } from './infrastructure/simulated-payment-provider.js';

/** The pages of payment and what is paid on them. */
@Module({
  // `PAYMENT_PROVIDER` accepts only the simulated one for now, so there is nothing to choose.
  providers: [{ provide: PaymentProvider, useClass: SimulatedPaymentProvider }],
  exports: [PaymentProvider],
})
export class PaymentsModule {}
