import { Card } from '../../../components/card/card';
import { Field } from '../../../components/field/field';
import styles from './settings.module.css';
import { StoreLink } from './store-link';
import { toFieldValues, type StoreSettings } from './store-settings';
import { TIMEZONES } from './timezones';

const PUBLIC_DATA = 'Fica público na vitrine.';

interface FieldsProps {
  settings: StoreSettings;
  getFieldError(name: string): string | undefined;
}

/** The name of each field is its name in the api. */
export function StoreFields({ settings, getFieldError }: FieldsProps) {
  const values = toFieldValues(settings);
  return (
    <Card title="Loja">
      <div className={styles.fields}>
        <div className={styles.wide}>
          <Field
            label="Nome da loja"
            name="name"
            defaultValue={values.name}
            error={getFieldError('name')}
          />
        </div>
        <div className={styles.wide}>
          <Field
            label="Endereço da loja online"
            name="slug"
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            defaultValue={values.slug}
            error={getFieldError('slug')}
          />
          <StoreLink key={settings.slug} slug={settings.slug} />
        </div>
        <Field
          label="Telefone"
          name="phone"
          type="tel"
          help={PUBLIC_DATA}
          defaultValue={values.phone}
          error={getFieldError('phone')}
        />
        <Field
          label="Endereço para retirada"
          name="pickupAddress"
          help={`${PUBLIC_DATA} Só faz entrega? Desligue a retirada em Áreas de entrega.`}
          defaultValue={values.pickupAddress}
          error={getFieldError('pickupAddress')}
        />
      </div>
    </Card>
  );
}

export function DateFields({ settings, getFieldError }: FieldsProps) {
  const values = toFieldValues(settings);
  return (
    <Card title="Datas dos pedidos">
      <div className={styles.fields}>
        <Field
          as="select"
          label="Fuso horário"
          name="timezone"
          help="Escolha a cidade com o mesmo horário da sua loja."
          defaultValue={values.timezone}
          error={getFieldError('timezone')}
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
          defaultValue={values.maxAdvanceDays}
          error={getFieldError('maxAdvanceDays')}
        />
      </div>
    </Card>
  );
}
