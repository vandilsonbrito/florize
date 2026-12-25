import { Alert } from '../../../components/alert/alert';
import { Button } from '../../../components/button/button';

/** What the capture shows below the title of this component, and nothing else. */
export function SheetExample() {
  return (
    <>
      <Alert tone="success" title="Agenda salva">
        Os novos horários já valem na vitrine.
      </Alert>
      <Alert tone="attention" title="Faltam 5 minutos para pagar">
        Pague até 13h27 para manter o horário.
      </Alert>
      <Alert tone="error" title="Não conseguimos salvar">
        Confira a internet e tente de novo.
      </Alert>
    </>
  );
}

/** What the capture does not show, and the component at work. */
export function ExtraExample() {
  return (
    <>
      <Alert tone="info" title="Já pagou?">
        Se o Pix saiu da sua conta, espere um pouco. Vamos conferir e avisar por e-mail.
      </Alert>
      <Alert
        tone="error"
        title="Este horário acabou de ser preenchido"
        actions={<Button variant="secondary">Ver outros horários</Button>}
      >
        Escolha outro; seu carrinho está salvo.
      </Alert>
    </>
  );
}
