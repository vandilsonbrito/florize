import type { ReactNode } from 'react';
import styles from './settings.module.css';

export function SettingsHeader({ children }: { children?: ReactNode }) {
  return (
    <header className={styles.header}>
      <div>
        <h1>Configurações</h1>
        <p className={styles.subtitle}>Dados da loja online</p>
      </div>
      {children}
    </header>
  );
}
