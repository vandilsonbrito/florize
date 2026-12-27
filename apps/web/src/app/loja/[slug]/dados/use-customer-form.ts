import { useEffect, useRef, useState, type SubmitEvent } from 'react';
import { flushSync } from 'react-dom';
import { runAfterPress } from '../../../../components/field/after-press';
import {
  readCustomerData,
  saveCustomerData,
  type CustomerData,
} from '../../../../lib/customer-data';
import { getFieldMessage } from '../../../../lib/error-messages';
import { validateCustomer } from './validate-customer';

const EMPTY: CustomerData = {
  buyer: { name: '', email: '', phone: '' },
  isGift: true,
  recipient: { name: '', phone: '' },
  address: { cep: '', street: '', neighborhood: '', city: '', number: '', complement: '' },
};

/** What was typed, kept at every change, and what is wrong with it. */
export function useCustomerForm(storeId: string) {
  // Only read in the browser: the form is drawn after the cart is.
  const [data, setData] = useState(() => readCustomerData(storeId) ?? EMPTY);
  // An error appears once its field is left, or once the person tries to pay.
  const [left, setLeft] = useState<ReadonlySet<string>>(new Set());
  const [isTried, setIsTried] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const codes = validateCustomer(data);

  useEffect(() => saveCustomerData(storeId, data), [storeId, data]);

  const form = {
    data,
    change<Key extends keyof CustomerData>(key: Key, value: CustomerData[Key]) {
      setData((current) => ({ ...current, [key]: value }));
    },
    leave(path: string) {
      runAfterPress(() => setLeft((current) => new Set(current).add(path)));
    },
    getError(path: string): string | undefined {
      const code = codes[path];
      return code && (isTried || left.has(path)) ? getFieldMessage(path, code) : undefined;
    },
    submit(event: SubmitEvent<HTMLFormElement>) {
      event.preventDefault();
      flushSync(() => setIsTried(true));
      formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
    },
  };
  // Apart from the rest, which the fields read while the page is drawn.
  return { formRef, form };
}

export type CustomerFormState = ReturnType<typeof useCustomerForm>['form'];
