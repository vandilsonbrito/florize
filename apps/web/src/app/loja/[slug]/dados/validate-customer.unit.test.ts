import { describe, expect, it } from 'vitest';
import type { CustomerData } from '../../../../lib/customer-data';
import { validateCustomer } from './validate-customer';

const DATA: CustomerData = {
  buyer: { name: 'Rafael Nogueira', email: 'rafael@exemplo.com', phone: '(41) 90000-0142' },
  isGift: true,
  recipient: { name: 'Célia Nogueira', phone: '' },
  address: { cep: '', street: '', neighborhood: '', city: '', number: '', complement: '' },
};
const DOMAIN = '@exemplo.com';
const emailOf = (length: number) => 'a'.repeat(length - DOMAIN.length) + DOMAIN;

const buyer = (change: Partial<CustomerData['buyer']>) => ({
  ...DATA,
  buyer: { ...DATA.buyer, ...change },
});

describe('the data of the customer', () => {
  it('CHEC-09 finds nothing wrong in complete data', () => {
    expect(validateCustomer(DATA)).toEqual({});
  });

  it('CHEC-09 takes spaces alone as empty', () => {
    expect(validateCustomer(buyer({ name: '   ' }))).toEqual({ 'buyer.name': 'REQUIRED' });
  });

  it.each(['rafael', 'rafael@', 'rafael@exemplo', 'ra fael@exemplo.com'])(
    'CHEC-10 refuses the e-mail %s',
    (email) => {
      expect(validateCustomer(buyer({ email }))).toEqual({ 'buyer.email': 'INVALID_EMAIL' });
    },
  );

  it.each(['4190000014', '419000001420', 'a41900000142'])(
    'CHEC-10 refuses the phone %s',
    (phone) => {
      expect(validateCustomer(buyer({ phone }))).toEqual({ 'buyer.phone': 'INVALID_PHONE' });
    },
  );

  it('CHEC-10 refuses a phone of who receives that is filled in part', () => {
    const data = { ...DATA, recipient: { name: 'Célia', phone: '41 9000' } };

    expect(validateCustomer(data)).toEqual({ 'recipient.phone': 'INVALID_PHONE' });
  });

  it('CHEC-87 takes names up to 120 characters, an emoji being one, and e-mails up to 254', () => {
    const data = {
      ...buyer({ name: `${'a'.repeat(119)}🌷`, email: emailOf(254) }),
      recipient: { name: 'a'.repeat(120), phone: '' },
    };

    expect(validateCustomer(data)).toEqual({});
  });

  it('CHEC-87 refuses one character more', () => {
    const data = {
      ...buyer({ name: 'a'.repeat(121), email: emailOf(255) }),
      recipient: { name: 'a'.repeat(121), phone: '' },
    };

    expect(validateCustomer(data)).toEqual({
      'buyer.name': 'TOO_LONG',
      'buyer.email': 'TOO_LONG',
      'recipient.name': 'TOO_LONG',
    });
  });

  it('CHEC-04 does not look at who receives when it is the buyer', () => {
    const data = { ...DATA, isGift: false, recipient: { name: '', phone: '1' } };

    expect(validateCustomer(data)).toEqual({});
  });
});
