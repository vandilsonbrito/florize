'use client';

import { useState } from 'react';
import { Checkbox, RadioGroup } from '../../../components/checkbox/checkbox';
import styles from './checkbox.module.css';

type Recipient = 'other' | 'self';

/** What the capture shows below the title of this component, and nothing else. */
export function SheetExample() {
  return (
    <div className={styles.row}>
      <Checkbox label="Com cartão" defaultChecked />
      <Checkbox label="Embrulho extra" />
    </div>
  );
}

/** What the capture does not show, and the component at work. */
export function ExtraExample() {
  const [hasCard, setHasCard] = useState(false);
  const [recipient, setRecipient] = useState<Recipient>('other');

  return (
    <>
      <Checkbox
        label="Enviar com cartão"
        checked={hasCard}
        onChange={(event) => setHasCard(event.target.checked)}
      />
      <RadioGroup<Recipient>
        legend="Quem vai receber?"
        name="recipient"
        options={[
          { value: 'other', label: 'Outra pessoa, é um presente' },
          { value: 'self', label: 'Eu mesmo' },
        ]}
        value={recipient}
        onChange={setRecipient}
      />
    </>
  );
}
