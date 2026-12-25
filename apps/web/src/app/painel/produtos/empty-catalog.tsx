import { Flower2 } from 'lucide-react';
import { ScreenState } from '../../../components/screen-state/screen-state';

export function EmptyCatalog() {
  return (
    <ScreenState icon={<Flower2 />} title="Nenhum arranjo cadastrado" headingLevel={2}>
      Os arranjos da loja aparecem aqui.
    </ScreenState>
  );
}
