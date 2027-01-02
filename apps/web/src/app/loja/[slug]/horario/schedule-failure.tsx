import { CloudOff, MessageCircle, RefreshCw } from 'lucide-react';
import { Button } from '../../../../components/button/button';
import { ScreenState } from '../../../../components/screen-state/screen-state';
import { whatsappAddress } from '../../../../lib/whatsapp-address';
import styles from './schedule-failure.module.css';

export function ScheduleFailure({ phone, retry }: { phone: string | null; retry: () => void }) {
  return (
    <main className={styles.failure}>
      <div className={styles.message}>
        <ScreenState icon={<CloudOff />} title="Não conseguimos carregar os horários">
          Pode ser a sua internet ou um problema nosso. Seu carrinho está salvo.
        </ScreenState>
      </div>
      <div className={styles.actions}>
        <Button size="large" fullWidth icon={<RefreshCw />} onClick={retry}>
          Tentar de novo
        </Button>
        {phone && (
          <Button
            href={whatsappAddress(phone)}
            variant="secondary"
            size="large"
            fullWidth
            icon={<MessageCircle />}
          >
            Falar com a loja
          </Button>
        )}
      </div>
    </main>
  );
}
