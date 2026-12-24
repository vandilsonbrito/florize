import { CheckoutSteps } from '../../../components/checkout-steps/checkout-steps';

/** The content of the document, and the component at work. */
export function ExtraExample() {
  return (
    <>
      <CheckoutSteps current={1} />
      <CheckoutSteps current={2} />
      <CheckoutSteps current={3} />
    </>
  );
}
