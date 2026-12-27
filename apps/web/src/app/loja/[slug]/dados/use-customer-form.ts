import { useEffect, useRef, useState, type SubmitEvent } from 'react';
import { flushSync } from 'react-dom';
import { runAfterPress } from '../../../../components/field/after-press';
import {
  readCustomerData,
  saveCustomerData,
  type CustomerData,
} from '../../../../lib/customer-data';
import { getFieldMessage } from '../../../../lib/error-messages';
import type { ChosenTime } from './chosen-time';
import { isReadyAddress, startAddress } from './start-address';
import type { Purchase } from './use-purchase';
import { validateCustomer, type AddressKind } from './validate-customer';

const EMPTY: CustomerData = {
  buyer: { name: '', email: '', phone: '' },
  isGift: true,
  recipient: { name: '', phone: '' },
  address: { cep: '', street: '', neighborhood: '', city: '', number: '', complement: '' },
};

/** What was typed, kept at every change, and what is wrong with it. */
export function useCustomerForm(storeId: string, choice: ChosenTime, purchase: Purchase) {
  // Only read in the browser: the form is drawn after the cart is.
  const [data, setData] = useState(() => {
    const saved = readCustomerData(storeId) ?? EMPTY;
    if (choice.method === 'pickup') return saved;
    return { ...saved, address: startAddress(saved.address, choice) };
  });
  // An error appears once its field is left, or once the person tries to pay.
  const [left, setLeft] = useState<ReadonlySet<string>>(new Set());
  const [isTried, setIsTried] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const codes = validateCustomer(data, addressKind(choice));

  useEffect(() => saveCustomerData(storeId, data), [storeId, data]);

  function focusFirstError() {
    formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
  }

  // What the api refused appears once it answers.
  useEffect(() => {
    if (purchase.failure) focusFirstError();
  }, [purchase.failure]);

  const form = {
    data,
    change<Key extends keyof CustomerData>(key: Key, value: CustomerData[Key]) {
      setData((current) => ({ ...current, [key]: value }));
      // What the api said of this part is about what was there before.
      purchase.forgetField(key);
    },
    leave(path: string) {
      runAfterPress(() => setLeft((current) => new Set(current).add(path)));
    },
    getError(path: string): string | undefined {
      const typed = isTried || left.has(path) ? codes[path] : undefined;
      const code = typed ?? purchase.getFieldCode(path);
      return code && getFieldMessage(path, code);
    },
    submit(event: SubmitEvent<HTMLFormElement>) {
      event.preventDefault();
      flushSync(() => setIsTried(true));
      if (Object.keys(codes).length === 0) void purchase.pay(data);
      else focusFirstError();
    },
  };
  // Apart from the rest, which the fields read while the page is drawn.
  return { formRef, form };
}

function addressKind({ method, address }: ChosenTime): AddressKind {
  if (method === 'pickup') return 'none';
  return isReadyAddress(address) ? 'ready' : 'typed';
}

export type CustomerFormState = ReturnType<typeof useCustomerForm>['form'];
