import { CalendarX } from 'lucide-react';
import { Button } from '../../../components/button/button';
import { Card } from '../../../components/card/card';

/** The content of the document, and the component at work. */
export function ExtraExample() {
  return (
    <>
      <Card title="Destinatário" headingLevel={3}>
        <strong>Célia Nogueira</strong>
        <br />
        Rua Fictícia, 85, ap. 32
        <br />
        Batel, Curitiba
      </Card>
      <Card
        title="Datas fechadas"
        headingLevel={3}
        actions={
          <Button variant="secondary" icon={<CalendarX />}>
            Fechar uma data
          </Button>
        }
      >
        Dom., 9 de maio
      </Card>
    </>
  );
}
