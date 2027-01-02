import { useState } from 'react';
import { useIsReady } from '../../../lib/use-is-ready';
import styles from './store-link.module.css';

/** `slug` is the saved one: what is being typed does not work yet. */
export function StoreLink({ slug }: { slug: string }) {
  const isReady = useIsReady();
  const [message, setMessage] = useState('');
  // Only the browser knows at which domain the dashboard is open.
  const url = isReady ? `${window.location.origin}/loja/${slug}` : '';

  async function copy(): Promise<void> {
    setMessage('');
    try {
      await navigator.clipboard.writeText(url);
      setMessage('Link copiado');
    } catch {
      setMessage('Não foi possível copiar. Selecione o link e copie.');
    }
  }

  return (
    <div className={styles.link}>
      <span className={styles.address}>Seu link: {url}</span>
      <button type="button" className={styles.copy} disabled={!isReady} onClick={() => void copy()}>
        Copiar link
      </button>
      {/* Always in the page, so that screen readers announce the text that enters it. */}
      <span role="status">{message}</span>
    </div>
  );
}
