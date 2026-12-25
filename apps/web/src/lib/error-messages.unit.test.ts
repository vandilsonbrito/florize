import { describe, expect, it } from 'vitest';
import { getFailureMessage, getFieldMessage } from './error-messages';

const TRY_AGAIN = 'Não foi possível criar a loja agora. Tente de novo.';

const failWith = (code: string, retryAfter = 0) =>
  getFailureMessage({ code, fields: [], retryAfter }, 'criar a loja');

describe('getFailureMessage', () => {
  it('AUTH-16 does not say which of the two is wrong', () => {
    expect(failWith('INVALID_CREDENTIALS')).toBe('E-mail ou senha incorretos.');
  });

  it.each([
    [0, '1 minuto'],
    [1, '1 minuto'],
    [60, '1 minuto'],
    [61, '2 minutos'],
    [900, '15 minutos'],
  ])('AUTH-19 rounds the wait up: %i seconds', (seconds, wait) => {
    expect(failWith('TOO_MANY_ATTEMPTS', seconds)).toBe(
      `Muitas tentativas. Tente de novo em ${wait}.`,
    );
  });

  it.each([
    ['ALREADY_HAS_STORE', 'Sua conta já participa de uma loja.'],
    ['UNAUTHENTICATED', 'Sua sessão terminou. Entre de novo.'],
    ['NO_ACTIVE_STORE', 'Sua conta não participa mais desta loja.'],
    ['FORBIDDEN', 'Só a dona ou o dono pode fazer isso.'],
    ['VALIDATION_FAILED', 'Confira os dados e tente de novo.'],
  ])('has a text for %s', (code, text) => {
    expect(failWith(code)).toBe(text);
  });

  it.each([
    ['TEAM-80', 'INVITATION_CHANGED', 'Este convite mudou. A lista foi atualizada.'],
    ['TEAM-51', 'CANNOT_REMOVE_OWNER', 'Não dá para remover a dona ou o dono da loja.'],
  ])('%s explains %s', (_, code, text) => {
    expect(failWith(code)).toBe(text);
  });

  it.each(['SERVICE_UNAVAILABLE', 'INTERNAL_ERROR', 'INVALID_ORIGIN', 'SOMETHING_NEW', 'toString'])(
    'AUTH-22 asks to try again, without a technical text: %s',
    (code) => {
      expect(failWith(code)).toBe(TRY_AGAIN);
    },
  );
});

describe('getFieldMessage', () => {
  const SLUG_RULE = 'Use de 3 a 50 caracteres: letras minúsculas sem acento, números e hífen.';

  it.each([
    ['storeName', 'REQUIRED', 'Preencha este campo.'],
    ['storeName', 'TOO_LONG', 'Use até 80 caracteres.'],
    ['name', 'TOO_LONG', 'Use até 80 caracteres.'],
    ['email', 'INVALID_EMAIL', 'Confira o e-mail. Exemplo: nome@exemplo.com.'],
    ['email', 'TOO_LONG', 'Use até 254 caracteres.'],
    ['email', 'EMAIL_TAKEN', 'Já existe uma conta com este e-mail.'],
    ['password', 'TOO_SHORT', 'Use pelo menos 10 caracteres.'],
    ['password', 'TOO_LONG', 'Use até 128 caracteres.'],
    ['slug', 'INVALID_SLUG', SLUG_RULE],
    ['slug', 'TOO_SHORT', SLUG_RULE],
    ['slug', 'TOO_LONG', SLUG_RULE],
    ['slug', 'SLUG_TAKEN', 'Este endereço já está em uso. Escolha outro.'],
  ])('AUTH-06 says how to fix %s with %s', (path, code, text) => {
    expect(getFieldMessage(path, code)).toBe(text);
  });

  it.each([
    [
      'CONF-40',
      'phone',
      'INVALID_PHONE',
      'Informe o DDD e o número, com 10 ou 11 dígitos. Exemplo: (41) 90000-0210.',
    ],
    ['CONF-05', 'pickupAddress', 'TOO_LONG', 'Use até 200 caracteres.'],
    ['CONF-21', 'timezone', 'INVALID_TIMEZONE', 'Escolha um fuso horário da lista.'],
    ['CONF-21', 'maxAdvanceDays', 'OUT_OF_RANGE', 'Use um número inteiro de 1 a 365.'],
  ])('%s says how to fix %s with %s', (_, path, code, text) => {
    expect(getFieldMessage(path, code)).toBe(text);
  });

  it.each([
    ['TEAM-77', 'ALREADY_IN_TEAM', 'Esta pessoa já está na equipe.'],
    ['TEAM-78', 'INVITATION_OPEN', 'Já existe um convite aberto para este e-mail.'],
  ])('%s says on the e-mail field what %s means', (_, code, text) => {
    expect(getFieldMessage('email', code)).toBe(text);
  });

  it('has a general text for an unknown code', () => {
    expect(getFieldMessage('name', 'INVALID')).toBe('Confira este campo.');
  });
});
