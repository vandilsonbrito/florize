'use client';

import { useState } from 'react';
import { Button } from '../../../components/button/button';
import { PaymentDeadline } from '../../../components/payment-deadline/payment-deadline';

/** What the capture shows below the title of this component, and nothing else. */
export function SheetExample() {
  return (
    <PaymentDeadline
      serverNow="2027-05-07T16:13:20Z"
      endsAt="2027-05-07T16:27:00Z"
      title="Pague até 13h27"
      onExpire={() => {}}
    >
      sex., 7 de maio, 10h às 12h
    </PaymentDeadline>
  );
}

/** A deadline that is short enough to see the end. */
export function ExtraExample() {
  const [deadline, setDeadline] = useState<{ serverNow: string; endsAt: string } | null>(null);
  const [count, setCount] = useState(0);

  function start() {
    const now = Date.now();
    setDeadline({
      serverNow: new Date(now).toISOString(),
      endsAt: new Date(now + 5000).toISOString(),
    });
  }

  // Asks for the hour again at the end, like a screen that loads its data again.
  function expire() {
    setCount((previous) => previous + 1);
    setDeadline((previous) => previous && { ...previous, serverNow: new Date().toISOString() });
  }

  return (
    <>
      <Button variant="secondary" onClick={start}>
        Começar um prazo de 5 segundos
      </Button>
      {deadline && <PaymentDeadline {...deadline} title="Pague em 5 segundos" onExpire={expire} />}
      <span role="status">{`Fim avisado ${count} ${count === 1 ? 'vez' : 'vezes'}`}</span>
    </>
  );
}
