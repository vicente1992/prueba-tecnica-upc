import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { login } from '@/lib/api-client';
import type { ApiError } from '@/lib/api-errors';

export type LoginFormValues = {
  username: string;
  password: string;
};

const ONLY_SPACES = /^\s+$/;

export function useLoginForm(onAuthenticated: () => void) {
  const [serverError, setServerError] = useState<ApiError | null>(null);
  const {
    register,
    handleSubmit,
    setFocus,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    defaultValues: { username: '', password: '' },
  });

  const submit = handleSubmit(async (values) => {
    setServerError(null);
    const result = await login(values.username.trim(), values.password);
    if (!result.ok) {
      setServerError(result.error);
      setFocus('password');
      return;
    }
    onAuthenticated();
  });

  return {
    register,
    errors,
    isSubmitting,
    serverError,
    submit,
    usernameRules: {
      validate: (value: string) => value.trim().length > 0 || 'El usuario es requerido.',
    },
    passwordRules: {
      validate: (value: string) =>
        (value.length > 0 && !ONLY_SPACES.test(value)) || 'La contraseña es requerida.',
    },
  };
}
