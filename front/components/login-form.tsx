'use client';

import { useLoginForm } from '@/hooks/use-login-form';

type LoginFormProps = {
  onAuthenticated: () => void;
};

export function LoginForm({ onAuthenticated }: LoginFormProps) {
  const {
    register,
    errors,
    isSubmitting,
    serverError,
    submit,
    usernameRules,
    passwordRules,
  } = useLoginForm(onAuthenticated);

  return (
    <form onSubmit={submit} className="flex w-full max-w-sm flex-col gap-4" noValidate>
      <div className="flex flex-col gap-1">
        <label htmlFor="username" className="text-sm font-medium">
          Usuario
        </label>
        <input
          id="username"
          type="email"
          autoComplete="username"
          disabled={isSubmitting}
          aria-invalid={errors.username ? true : undefined}
          aria-describedby={errors.username ? 'username-error' : undefined}
          className="rounded border border-zinc-300 px-3 py-2 disabled:opacity-60 dark:border-zinc-700 dark:bg-zinc-900"
          {...register('username', usernameRules)}
        />
        {errors.username ? (
          <p id="username-error" className="text-sm text-red-600">
            {errors.username.message}
          </p>
        ) : null}
      </div>

      <div className="flex flex-col gap-1">
        <label htmlFor="password" className="text-sm font-medium">
          Contraseña
        </label>
        <input
          id="password"
          type="password"
          autoComplete="current-password"
          disabled={isSubmitting}
          aria-invalid={errors.password ? true : undefined}
          aria-describedby={errors.password ? 'password-error' : undefined}
          className="rounded border border-zinc-300 px-3 py-2 disabled:opacity-60 dark:border-zinc-700 dark:bg-zinc-900"
          {...register('password', passwordRules)}
        />
        {errors.password ? (
          <p id="password-error" className="text-sm text-red-600">
            {errors.password.message}
          </p>
        ) : null}
      </div>

      <div aria-live="polite" id="login-error" role="alert" className="min-h-6 text-sm text-red-600">
        {serverError?.message ?? ''}
      </div>

      <button
        type="submit"
        disabled={isSubmitting}
        className="rounded bg-zinc-900 px-4 py-2 font-medium text-white disabled:opacity-60 dark:bg-zinc-100 dark:text-zinc-900"
      >
        {isSubmitting ? 'Ingresando…' : 'Ingresar'}
      </button>
    </form>
  );
}
