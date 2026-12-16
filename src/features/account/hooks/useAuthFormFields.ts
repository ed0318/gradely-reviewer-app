import { useMemo, useState } from 'react';
import type { AuthMode } from '../components/AuthModeTabs';
import { listPasswordRules, looksLikeEmail, meetsPasswordRules } from '../passwordRules';

export type AuthFormFields = { email: string; password: string; confirmation: string };
export const EMPTY_FIELDS: AuthFormFields = { email: '', password: '', confirmation: '' };

/**
 * The two tabs' fields: Log in and Create account each keep their own. What was typed under Log in is somebody's
 * existing account; it does not carry over to Create account.
 */
export function useAuthFormFields(onEdit: () => void) {
  const [mode, setMode] = useState<AuthMode>('login');
  const [fieldsByMode, setFieldsByMode] = useState<Record<AuthMode, AuthFormFields>>({ login: EMPTY_FIELDS, signup: EMPTY_FIELDS });
  const isSignup = mode === 'signup';
  const fields = fieldsByMode[mode];

  const setField = (patch: Partial<AuthFormFields>) => {
    onEdit();
    setFieldsByMode((all) => ({ ...all, [mode]: { ...all[mode], ...patch } }));
  };

  const passwordRules = useMemo(() => listPasswordRules(fields.password, fields.confirmation), [fields.password, fields.confirmation]);
  const hasValidFields = looksLikeEmail(fields.email) && (isSignup ? meetsPasswordRules(fields.password, fields.confirmation) : fields.password.length > 0);

  return {
    mode,
    setMode,
    isSignup,
    fields,
    hasValidFields,
    passwordRules,
    setEmail: (email: string) => setField({ email }),
    setPassword: (password: string) => setField({ password }),
    setConfirmation: (confirmation: string) => setField({ confirmation }),
    clearAll: () => setFieldsByMode({ login: EMPTY_FIELDS, signup: EMPTY_FIELDS }),
    /** Create account said the email has an account: carry it to Log in, without the password. */
    carryEmailToLogIn: (email: string) => {
      setFieldsByMode((all) => ({ ...all, login: { ...EMPTY_FIELDS, email } }));
      setMode('login');
    },
  };
}
