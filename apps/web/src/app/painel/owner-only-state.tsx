import { Lock } from 'lucide-react';
import { Button } from '../../components/button/button';
import { ScreenState } from '../../components/screen-state/screen-state';
import styles from './owner-only-state.module.css';

interface OwnerOnlyStateProps {
  /** With its article, as in "a equipe". */
  area: string;
  /** The full name. The text uses only the first one. */
  ownerName: string;
}

export function OwnerOnlyState({ area, ownerName }: OwnerOnlyStateProps) {
  const [firstName] = ownerName.trim().split(/\s+/);
  return (
    <div className={styles.state}>
      <ScreenState
        icon={<Lock />}
        title={`Só a dona ou o dono pode abrir ${area}`}
        action={<Button href="/painel/pedidos">Voltar aos pedidos</Button>}
      >
        {`Você entrou como funcionária ou funcionário. Peça a ${firstName} para fazer a mudança.`}
      </ScreenState>
    </div>
  );
}
