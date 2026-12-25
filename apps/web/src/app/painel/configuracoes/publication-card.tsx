import { Alert } from '../../../components/alert/alert';
import { Button } from '../../../components/button/button';
import { Card } from '../../../components/card/card';
import styles from './settings.module.css';

interface PublicationCardProps {
  isPublished: boolean;
  isReady: boolean;
  isSending: boolean;
  onToggle(): void;
  /** What the store is missing for what the person tried to do. */
  items: { path: string; text: string }[];
  /** Why it did not work, when no item explains it. */
  message?: string;
}

export function PublicationCard({ isPublished, items, message, ...button }: PublicationCardProps) {
  return (
    <Card title="Publicação">
      <div className={styles.publication}>
        <Alert
          tone={isPublished ? 'success' : 'info'}
          title={isPublished ? 'Loja publicada' : 'Loja não publicada'}
          actions={<ToggleButton isPublished={isPublished} {...button} />}
        >
          {isPublished ? 'Os clientes já veem a vitrine.' : 'Os clientes ainda não veem a vitrine.'}
        </Alert>
        {message && <Alert tone="error" title={message} />}
        {items.length > 0 && <MissingItems items={items} />}
      </div>
    </Card>
  );
}

type ToggleProps = Pick<PublicationCardProps, 'isPublished' | 'isReady' | 'isSending' | 'onToggle'>;

function ToggleButton({ isPublished, isReady, isSending, onToggle }: ToggleProps) {
  return (
    <Button
      variant="secondary"
      disabled={!isReady}
      saving={isSending}
      savingText={isPublished ? 'Despublicando' : 'Publicando'}
      onClick={onToggle}
    >
      {isPublished ? 'Despublicar loja' : 'Publicar loja'}
    </Button>
  );
}

function MissingItems({ items }: { items: PublicationCardProps['items'] }) {
  const needsArea = items.some(({ path }) => path === 'deliveryMethod');
  return (
    <Alert
      tone="error"
      title="Falta um passo"
      actions={
        needsArea && (
          <Button variant="secondary" href="/painel/areas">
            Ir para Áreas de entrega
          </Button>
        )
      }
    >
      <ul className={styles.missing}>
        {items.map(({ path, text }) => (
          <li key={path}>{text}</li>
        ))}
      </ul>
    </Alert>
  );
}
