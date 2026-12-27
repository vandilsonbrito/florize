import { Module } from '@nestjs/common';
import { Payments } from './application/payments.js';
import { PaymentProvider } from './domain/payment-provider.js';
import { PaymentRepository } from './infrastructure/payment.repository.js';
import { SimulatedPaymentProvider } from './infrastructure/simulated-payment-provider.js';

/** The pages of payment and what is paid on them. */
@Module({
  providers: [
    Payments,
    PaymentRepository,
    // `PAYMENT_PROVIDER` accepts only the simulated one for now, so there is nothing to choose.
    { provide: PaymentProvider, useClass: SimulatedPaymentProvider },
  ],
  exports: [Payments],
})
export class PaymentsModule {}
