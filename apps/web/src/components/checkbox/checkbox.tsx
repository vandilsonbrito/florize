import type { ComponentPropsWithoutRef } from 'react';
import styles from './checkbox.module.css';

export interface CheckboxProps extends Omit<ComponentPropsWithoutRef<'input'>, 'type'> {
  label: string;
}

export function Checkbox({ label, ...inputProps }: CheckboxProps) {
  return (
    <label className={styles.option}>
      <input {...inputProps} type="checkbox" className={styles.control} />
      <span className={styles.text}>{label}</span>
    </label>
  );
}

export interface RadioGroupProps<Value extends string> {
  /** The question that the options answer. */
  legend: string;
  /** For when the page already shows the question. Screen readers still get the legend. */
  legendHidden?: boolean;
  name: string;
  options: { value: Value; label: string }[];
  value: Value;
  onChange(value: Value): void;
}

export function RadioGroup<Value extends string>({
  legend,
  legendHidden = false,
  name,
  options,
  value,
  onChange,
}: RadioGroupProps<Value>) {
  return (
    <fieldset className={styles.group}>
      <legend className={legendHidden ? 'visually-hidden' : styles.legend}>{legend}</legend>
      <div className={styles.options}>
        {options.map((option) => (
          <label key={option.value} className={styles.option}>
            <input
              type="radio"
              className={styles.control}
              name={name}
              value={option.value}
              checked={option.value === value}
              onChange={() => onChange(option.value)}
            />
            <span className={styles.text}>{option.label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
