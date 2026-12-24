import { Logo } from '../../../components/logo/logo';
import styles from './logo.module.css';

/** The content of the document, and the component at work. */
export function ExtraExample() {
  return (
    <div className={styles.grid}>
      <div className={styles.white}>
        <Logo variant="principal" height={48} />
      </div>
      <div className={styles.rose}>
        <Logo variant="negativo" height={48} alt="Florize, versão branca" />
      </div>
      <div className={styles.white}>
        <Logo variant="simbolo" height={48} alt="Símbolo do Florize" />
      </div>
      <div className={styles.grey}>
        <Logo variant="icone" height={64} alt="Ícone do aplicativo" />
      </div>
    </div>
  );
}
