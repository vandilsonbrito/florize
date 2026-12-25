import { Card } from '../../../components/card/card';
import { Field } from '../../../components/field/field';
import { formatPhone } from './format-phone';
import styles from './settings.module.css';
import type { StoreSettings } from './store-settings';
import { TIMEZONES } from './timezones';

const PUBLIC_DATA = 'Fica público na vitrine.';

/** The name of each field is its name in the api. */
export function StoreFields({ settings }: { settings: StoreSettings }) {
  return (
    <Card title="Loja">
      <div className={styles.fields}>
        <Field label="Nome da loja" name="name" defaultValue={settings.name} />
        <Field
          label="Endereço da loja online"
          name="slug"
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          defaultValue={settings.slug}
        />
        <Field
          label="Telefone"
          name="phone"
          type="tel"
          help={PUBLIC_DATA}
          defaultValue={formatPhone(settings.phone)}
        />
        <Field
          label="Endereço para retirada"
          name="pickupAddress"
          help={PUBLIC_DATA}
          defaultValue={settings.pickupAddress ?? ''}
        />
      </div>
    </Card>
  );
}

export function DateFields({ settings }: { settings: StoreSettings }) {
  return (
    <Card title="Datas dos pedidos">
      <div className={styles.fields}>
        <Field
          as="select"
          label="Fuso horário"
          name="timezone"
          help="Escolha a cidade com o mesmo horário da sua loja."
          defaultValue={settings.timezone}
        >
          {TIMEZONES.map(({ id, name }) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
        </Field>
        <Field
          label="Limite de dias futuros"
          name="maxAdvanceDays"
          help="Até quantos dias à frente a loja aceita pedidos."
          inputMode="numeric"
          autoComplete="off"
          defaultValue={settings.maxAdvanceDays}
        />
      </div>
    </Card>
  );
}
