import { Alert } from '../../../components/alert/alert';
import { Button } from '../../../components/button/button';
import type { ApiFailure } from '../../../lib/api-client';
import { getFailureMessage, getFieldMessage } from '../../../lib/error-messages';

/** What no field of the form explains. */
export function SaveFailure({ failure }: { failure: ApiFailure }) {
  if (failure.code === 'PRODUCT_ARCHIVED') {
    return (
      <Alert
        tone="error"
        title="Este produto foi arquivado"
        actions={
          <Button href="/painel/produtos" variant="secondary">
            Voltar à lista
          </Button>
        }
      >
        Nada foi salvo.
      </Alert>
    );
  }

  const photos = failure.fields.find(({ path }) => path === 'photoIds');
  // The other fields show their own errors.
  if (!photos && failure.fields.length > 0) return null;

  return (
    <Alert tone="error" title="Nada foi salvo">
      {photos
        ? getFieldMessage('photoIds', photos.code)
        : getFailureMessage(failure, 'salvar o produto')}
    </Alert>
  );
}
