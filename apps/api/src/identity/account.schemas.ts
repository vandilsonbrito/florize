import { z } from 'zod';
import { requiredText } from '../shared/http/required-text.js';
import { countCharacters, emailText, passwordText } from './session.schemas.js';

const MAX_NAME_LENGTH = 80;
const MIN_PASSWORD_LENGTH = 10;

export const newAccountSchema = z.object({
  name: requiredText(MAX_NAME_LENGTH),
  email: emailText.pipe(z.email('INVALID_EMAIL')),
  password: passwordText.refine(
    (value) => countCharacters(value) >= MIN_PASSWORD_LENGTH,
    'TOO_SHORT',
  ),
});
