import Link from 'next/link';
import { Field } from '../../components/field/field';
import formStyles from '../access-form.module.css';
import styles from './account-fields.module.css';

interface AccountFieldsProps {
  getFieldError(name: string): string | undefined;
  isEmailTaken: boolean;
}

export function AccountFields({ getFieldError, isEmailTaken }: AccountFieldsProps) {
  return (
    <>
      <Field label="Seu nome" name="name" autoComplete="name" error={getFieldError('name')} />
      <div>
        <Field
          label="E-mail"
          name="email"
          type="email"
          autoComplete="username"
          error={getFieldError('email')}
        />
        {isEmailTaken && (
          <div className={styles.links}>
            <Link href="/entrar" className={formStyles.link}>
              Entrar
            </Link>
            <Link href="/recuperar-senha" prefetch={false} className={formStyles.link}>
              Recuperar a senha
            </Link>
          </div>
        )}
      </div>
      <Field
        label="Senha"
        name="password"
        type="password"
        autoComplete="new-password"
        help="Pelo menos 10 caracteres."
        error={getFieldError('password')}
      />
    </>
  );
}
