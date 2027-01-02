import { Button } from '../../../components/button/button';
import styles from './hero.module.css';
import { NextSlot } from './next-slot';

/** The top of the page of a store: what to do here, in the colour of the store. */
export function Hero({ slug }: { slug: string }) {
  return (
    <section className={styles.hero}>
      <div className={styles.content}>
        <div>
          <h1 className={styles.title}>Escolha o arranjo, o dia e o horário.</h1>
          <p className={styles.lead}>
            Só aparecem horários em que a floricultura consegue preparar seu pedido.
          </p>
        </div>
        <div className={styles.side}>
          <div className={styles.actions}>
            <Button href="#arranjos" size="large">
              Comprar flores
            </Button>
            <Button href={`/loja/${slug}/horario`} size="large" variant="outline">
              Ver horários
            </Button>
          </div>
          <NextSlot slug={slug} />
        </div>
      </div>
    </section>
  );
}
