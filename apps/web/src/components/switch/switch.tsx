'use client';

import styles from './switch.module.css';

export interface SwitchProps {
  /** What it turns on, as in "Zínias do campo à venda". It does not change with the state. */
  label: string;
  checked: boolean;
  onChange(checked: boolean): void;
  disabled?: boolean;
}

/** Turns on or off. In a form with "Salvar", the change is valid only after saving. */
export function Switch({ label, checked, onChange, disabled = false }: SwitchProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={styles.switch}
    >
      <span className={styles.track} />
      {checked ? 'Ligado' : 'Desligado'}
    </button>
  );
}
