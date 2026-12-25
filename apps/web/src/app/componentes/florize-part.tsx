import { Example } from './example';
import { SheetExample as CapacityIndicator } from './examples/capacity-indicator';
import { SheetExample as CepField } from './examples/cep-field';
import { SheetExample as OrderCard } from './examples/order-card';
import { SheetExample as PaymentDeadline } from './examples/payment-deadline';
import { SheetExample as PhotoUpload } from './examples/photo-upload';
import { SheetExample as ProductCard } from './examples/product-card';
import { SheetExample as TimeSlotPicker } from './examples/time-slot-picker';
import { SheetExample as Timeline } from './examples/timeline';
import styles from './page.module.css';

export function FlorizePart() {
  return (
    <section className={styles.part}>
      <h1 className={styles.title}>Componentes próprios do Florize</h1>
      <div className={styles.grid}>
        <Example name="time-slot-picker" kind="sheet" title="Seletor de data e horário">
          <TimeSlotPicker />
        </Example>
        <div className={styles.stack}>
          <Example name="capacity-indicator" kind="sheet" title="Indicador de capacidade">
            <CapacityIndicator />
          </Example>
          <Example name="payment-deadline" kind="sheet" title="Aviso de prazo para pagar">
            <PaymentDeadline />
          </Example>
          <Example name="cep-field" kind="sheet" title="Campo de CEP">
            <CepField />
          </Example>
        </div>
        <Example name="order-card" kind="sheet" title="Cartão de pedido para a produção">
          <OrderCard />
        </Example>
        <Example name="photo-upload" kind="sheet" title="Envio de fotos">
          <PhotoUpload />
        </Example>
        <Example name="timeline" kind="sheet" title="Linha do tempo do pedido">
          <Timeline />
        </Example>
        <Example name="product-card" kind="sheet" title="Cartão de produto">
          <ProductCard />
        </Example>
      </div>
    </section>
  );
}
