'use client';

import { Scissors } from 'lucide-react';
import { useState } from 'react';
import { Button } from '../../../components/button/button';
import styles from './button.module.css';

/** What the capture shows below the title of this component, and nothing else. */
export function SheetExample() {
  return (
    <>
      <div className={styles.row}>
        <Button>Principal</Button>
        <Button variant="secondary">Secundário</Button>
        <Button variant="quiet">Discreto</Button>
        <Button variant="danger-outline">Cancelar pedido</Button>
        <Button variant="danger">Excluir</Button>
      </div>
      <div className={styles.row}>
        <Button variant="secondary" disabled>
          Indisponível
        </Button>
        <Button saving>Salvar</Button>
        <span className={styles.focused}>
          <Button variant="secondary">Foco visível</Button>
        </span>
      </div>
    </>
  );
}

/** What the capture does not show, and the component at work. */
export function ExtraExample() {
  const [count, setCount] = useState(0);
  const [saving, setSaving] = useState(false);
  const act = () => setCount((previous) => previous + 1);

  return (
    <>
      <div className={styles.row}>
        <Button size="large">Usar este horário</Button>
        <Button icon={<Scissors />}>Iniciar preparo</Button>
        <Button variant="outline">Ver horários</Button>
        <Button variant="secondary" href="#button-extra">
          Novo produto
        </Button>
      </div>
      <Button size="large" fullWidth>
        Continuar
      </Button>
      <form
        className={styles.row}
        onSubmit={(event) => {
          event.preventDefault();
          act();
          setSaving(true);
        }}
      >
        <Button type="submit" saving={saving}>
          Salvar
        </Button>
        <Button variant="secondary" onClick={() => setSaving(false)}>
          Terminar
        </Button>
        <Button variant="secondary" disabled onClick={act}>
          Indisponível
        </Button>
        <span role="status">{`Acionado ${count} ${count === 1 ? 'vez' : 'vezes'}`}</span>
      </form>
    </>
  );
}
