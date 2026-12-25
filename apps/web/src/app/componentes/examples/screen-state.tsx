import { Hourglass, ShoppingBag } from 'lucide-react';
import { Button } from '../../../components/button/button';
import { ScreenState } from '../../../components/screen-state/screen-state';

/** The content of the document, and the component at work. */
export function ExtraExample() {
  return (
    <>
      <ScreenState
        icon={<Hourglass />}
        title="Sua reserva de 20 minutos terminou"
        headingLevel={3}
        action={<Button size="large">Escolher horário de novo</Button>}
      >
        O horário voltou a ficar disponível. Nada foi cobrado.
      </ScreenState>
      <ScreenState icon={<ShoppingBag />} title="Seu carrinho está vazio" headingLevel={3}>
        Escolha um arranjo e depois marque o dia e o horário.
      </ScreenState>
    </>
  );
}
