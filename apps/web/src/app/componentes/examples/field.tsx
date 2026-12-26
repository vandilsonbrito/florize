'use client';

import { useState } from 'react';
import { Button } from '../../../components/button/button';
import { Field } from '../../../components/field/field';
import styles from './field.module.css';

const EMAIL_ERROR = 'Falta o final do e-mail, como .com.';

/** What the capture shows below the title of this component, and nothing else. */
export function SheetExample() {
  return (
    <div className={styles.grid}>
      <Field label="Nome" defaultValue="Célia Nogueira" />
      <Field label="E-mail" defaultValue="rafael@exemplo" error={EMAIL_ERROR} />
      <Field as="select" label="Papel">
        <option>Funcionária ou funcionário</option>
        <option>Dona ou dono</option>
      </Field>
      <Field label="Complemento" optional placeholder="Apartamento, bloco" />
    </div>
  );
}

/** What the capture does not show, and the component at work. */
export function ExtraExample() {
  const [email, setEmail] = useState('');
  const isIncomplete = email !== '' && !/.@.+\../.test(email);

  return (
    <div className={styles.grid}>
      <Field
        label="E-mail"
        type="email"
        autoComplete="off"
        value={email}
        onChange={(event) => setEmail(event.target.value)}
        error={isIncomplete ? EMAIL_ERROR : undefined}
      />
      <Button type="button">Salvar e-mail</Button>
      <Field
        label="Celular com DDD"
        inputMode="tel"
        defaultValue="(41) 90000-0142"
        help="Só ligamos se houver problema com o pedido."
      />
      <Field
        as="textarea"
        label="Descrição"
        rows={3}
        defaultValue="Astromélias com folhas de eucalipto."
      />
      <Field label="Nome de quem recebe" size="large" defaultValue="Célia Nogueira" />
    </div>
  );
}
