import type { ReactNode } from 'react';
import type { ComponentName } from './components';
import styles from './page.module.css';

/** `sheet` is what a capture shows. `extra` is everything else, in the third part. */
export type ExampleKind = 'sheet' | 'extra';

/** The id of the element around an example, for links and for the tests. */
export function getExampleId(name: ComponentName, kind: ExampleKind): string {
  return `${name}-${kind}`;
}

interface ExampleProps {
  name: ComponentName;
  kind: ExampleKind;
  title: string;
  children: ReactNode;
}

export function Example({ name, kind, title, children }: ExampleProps) {
  return (
    <section id={getExampleId(name, kind)} className={styles.example}>
      <h2 className={styles.exampleTitle}>{title}</h2>
      {children}
    </section>
  );
}
