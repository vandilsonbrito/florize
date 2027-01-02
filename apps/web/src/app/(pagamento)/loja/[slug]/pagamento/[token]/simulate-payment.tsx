import { useState } from 'react';
import { Alert } from '../../../../../../components/alert/alert';
import { Button } from '../../../../../../components/button/button';
import { sendToApi } from '../../../../../../lib/api-client';

export function SimulatePayment({
  token,
  onConfirmed,
}: {
  token: string;
  onConfirmed: (body: unknown) => void;
}) {
  const [isSending, setSending] = useState(false);
  const [hasFailed, setFailed] = useState(false);

  async function simulate() {
    setSending(true);
    setFailed(false);
    const failure = await sendToApi(
      'POST',
      `/api/v1/order-links/${token}/simulated-payment`,
      undefined,
      onConfirmed,
    );
    setSending(false);
    setFailed(failure !== null);
  }

  return (
    <>
      {hasFailed && <Alert tone="error" title="Não foi possível simular o pagamento" />}
      <Button
        size="large"
        fullWidth
        saving={isSending}
        savingText="Simulando"
        onClick={() => void simulate()}
      >
        Simular pagamento aprovado
      </Button>
    </>
  );
}
