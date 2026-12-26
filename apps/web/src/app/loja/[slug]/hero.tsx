import { Button } from '../../../components/button/button';
import photo from '../../entrar/buque-astromelias.webp';
import smallPhoto from './buque-celular.webp';
import styles from './hero.module.css';
import { NextSlot } from './next-slot';

/** The same for every store: there is no field for it. */
export function Hero({ slug }: { slug: string }) {
  return (
    <div className={styles.hero}>
      <div className={styles.text}>
        <h1 className={styles.title}>Flores na hora que você marcar.</h1>
        <p className={styles.lead}>
          Escolha o arranjo, o dia e o horário. Só aparecem horários em que a floricultura consegue
          preparar seu pedido.
        </p>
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
      <picture className={styles.picture}>
        <source media="(max-width: 899px)" srcSet={smallPhoto.src} />
        {/* The largest thing of the page: it is asked for before the others. */}
        <img
          src={photo.src}
          alt=""
          width={photo.width}
          height={photo.height}
          fetchPriority="high"
        />
      </picture>
    </div>
  );
}
