'use client';

import { useState } from 'react';
import { Switch } from '../../../components/switch/switch';
import styles from './switch.module.css';

/** What the capture shows below the title of this component, and nothing else. */
export function SheetExample() {
  const [isForSale, setIsForSale] = useState(true);
  const [isPickupOn, setIsPickupOn] = useState(false);

  return (
    <div className={styles.row}>
      <Switch label="Produto à venda" checked={isForSale} onChange={setIsForSale} />
      <Switch label="Retirada na loja" checked={isPickupOn} onChange={setIsPickupOn} />
    </div>
  );
}

/** What the capture does not show, and the component at work. */
export function ExtraExample() {
  const [isForSale, setIsForSale] = useState(false);
  const [isPickupOn, setIsPickupOn] = useState(true);

  return (
    <>
      <div>
        <p className={styles.name}>Zínias do campo</p>
        <Switch label="Zínias do campo à venda" checked={isForSale} onChange={setIsForSale} />
      </div>
      <div>
        <p className={styles.name}>Retirada na loja, indisponível</p>
        <Switch label="Retirada na loja" checked={isPickupOn} onChange={setIsPickupOn} disabled />
      </div>
    </>
  );
}
