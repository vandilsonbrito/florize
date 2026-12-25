import { Card } from '../../../components/card/card';
import styles from './team.module.css';

export function RoleCards() {
  return (
    <div className={styles.cards}>
      <Card title="O que a dona ou o dono pode fazer">
        Tudo: pedidos, cancelamentos, produtos, agenda, áreas, equipe e configurações.
      </Card>
      <Card title="O que funcionários podem fazer">
        Ver os pedidos e a agenda, avançar o preparo e marcar um produto como indisponível. Não
        cancelam, não estornam e não mudam a loja.
      </Card>
    </div>
  );
}
