import { Users } from 'lucide-react';
import { Alert } from '../../../components/alert/alert';
import { describeOtherChange } from './advance-texts';
import styles from './orders.module.css';
import type { Refusal } from './use-advance-order';

interface RefusalNoticeProps {
  refusal: Refusal | null;
  timezone: string;
  /** In the list, the notice has to say which order it is about. */
  namesTheOrder?: boolean;
}

/** Keep it in the page even without a refusal, so that screen readers announce what enters it. */
export function RefusalNotice({ refusal, timezone, namesTheOrder = false }: RefusalNoticeProps) {
  return (
    <div aria-live="polite" className={styles.notice}>
      {refusal && !refusal.change && (
        <Alert tone="error" title={`A mudança no pedido ${refusal.code} não foi aplicada`}>
          Confira a internet e tente de novo.
        </Alert>
      )}
      {refusal?.change && (
        <Alert
          tone="info"
          icon={Users}
          title={`${namesTheOrder ? `Pedido ${refusal.code}: ` : ''}${describeOtherChange(refusal.change, timezone)}`}
        >
          Atualizamos a tela com a situação atual. Sua ação não foi aplicada.
        </Alert>
      )}
    </div>
  );
}
