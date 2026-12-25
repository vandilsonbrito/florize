import { Button } from '../../../components/button/button';
import { AccessPage } from '../../access-page';

export default function NotFound() {
  return (
    <AccessPage title="Este link não vale mais">
      <p>Peça outro link para criar uma senha nova.</p>
      <Button href="/recuperar-senha" size="large">
        Pedir outro link
      </Button>
    </AccessPage>
  );
}
