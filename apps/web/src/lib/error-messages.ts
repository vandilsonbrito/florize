import type { ApiFailure } from './api-client';

const FAILURE_MESSAGES = new Map([
  ['INVALID_CREDENTIALS', 'E-mail ou senha incorretos.'],
  ['ALREADY_HAS_STORE', 'Sua conta já participa de uma loja.'],
  ['UNAUTHENTICATED', 'Sua sessão terminou. Entre de novo.'],
  ['NO_ACTIVE_STORE', 'Sua conta não participa mais desta loja.'],
  ['FORBIDDEN', 'Só a dona ou o dono pode fazer isso.'],
  ['VALIDATION_FAILED', 'Confira os dados e tente de novo.'],
  ['INVITATION_CHANGED', 'Este convite mudou. A lista foi atualizada.'],
  ['CANNOT_REMOVE_OWNER', 'Não dá para remover a dona ou o dono da loja.'],
  ['PRODUCT_WITHOUT_PHOTO', 'Este produto precisa de uma foto para ficar à venda.'],
  ['PRODUCT_ARCHIVED', 'Este produto foi arquivado.'],
]);

/** `action` completes the general text, as in "Não foi possível entrar agora." */
export function getFailureMessage({ code, retryAfter }: ApiFailure, action: string): string {
  if (code === 'TOO_MANY_ATTEMPTS') {
    return `Muitas tentativas. Tente de novo em ${formatMinutes(retryAfter)}.`;
  }
  return FAILURE_MESSAGES.get(code) ?? `Não foi possível ${action} agora. Tente de novo.`;
}

function formatMinutes(seconds: number): string {
  const minutes = Math.max(1, Math.ceil(seconds / 60));
  return minutes === 1 ? '1 minuto' : `${minutes} minutos`;
}

const SLUG_RULE = 'Use de 3 a 50 caracteres: letras minúsculas sem acento, números e hífen.';

const CELLPHONE_RULE = 'Informe o DDD e o número, com 11 dígitos. Exemplo: (41) 90000-0142.';

/** By code or, when the text depends on the field, by field and code. */
const FIELD_MESSAGES = new Map([
  ['REQUIRED', 'Preencha este campo.'],
  ['INVALID_EMAIL', 'Confira o e-mail. Exemplo: nome@exemplo.com.'],
  ['EMAIL_TAKEN', 'Já existe uma conta com este e-mail.'],
  ['SLUG_TAKEN', 'Este endereço já está em uso. Escolha outro.'],
  ['INVALID_SLUG', SLUG_RULE],
  ['slug TOO_SHORT', SLUG_RULE],
  ['slug TOO_LONG', SLUG_RULE],
  ['storeName TOO_LONG', 'Use até 80 caracteres.'],
  ['name TOO_LONG', 'Use até 80 caracteres.'],
  ['address.street TOO_LONG', 'Use até 120 caracteres.'],
  ['address.neighborhood TOO_LONG', 'Use até 80 caracteres.'],
  ['address.city TOO_LONG', 'Use até 80 caracteres.'],
  ['address.complement TOO_LONG', 'Use até 60 caracteres.'],
  ['address.number TOO_LONG', 'Use até 10 caracteres.'],
  ['buyer.name TOO_LONG', 'Use até 120 caracteres.'],
  ['buyer.email TOO_LONG', 'Use até 254 caracteres.'],
  ['buyer.phone INVALID_PHONE', CELLPHONE_RULE],
  ['recipient.name TOO_LONG', 'Use até 120 caracteres.'],
  ['recipient.phone INVALID_PHONE', CELLPHONE_RULE],
  ['email TOO_LONG', 'Use até 254 caracteres.'],
  ['password TOO_SHORT', 'Use pelo menos 10 caracteres.'],
  ['password TOO_LONG', 'Use até 128 caracteres.'],
  ['INVALID_PHONE', 'Informe o DDD e o número, com 10 ou 11 dígitos. Exemplo: (41) 90000-0210.'],
  ['pickupAddress TOO_LONG', 'Use até 200 caracteres.'],
  ['logoPhotoId INVALID_PHOTO', 'A logo não foi aceita. Envie o arquivo de novo.'],
  ['INVALID_COLOR', 'Escolha uma das cores da lista.'],
  ['INVALID_TIMEZONE', 'Escolha um fuso horário da lista.'],
  ['OUT_OF_RANGE', 'Use um número inteiro de 1 a 365.'],
  ['ALREADY_IN_TEAM', 'Esta pessoa já está na equipe.'],
  ['description TOO_LONG', 'Use até 1.000 caracteres.'],
  ['INVALID_PRICE', 'Use um preço de R$ 0,01 a R$ 10.000,00.'],
  ['INVALID_PHOTO', 'Uma das fotos não foi aceita. Remova a foto e envie de novo.'],
  ['TOO_MANY_PHOTOS', 'Cada produto tem até 6 fotos.'],
  ['INVITATION_OPEN', 'Já existe um convite aberto para este e-mail.'],
]);

export function getFieldMessage(path: string, code: string): string {
  return FIELD_MESSAGES.get(`${path} ${code}`) ?? FIELD_MESSAGES.get(code) ?? 'Confira este campo.';
}
