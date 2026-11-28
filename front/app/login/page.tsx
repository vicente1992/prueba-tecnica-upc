'use client';

import { Suspense } from 'react';
import { LoginForm } from '@/components/login-form';
import { useLoginPage } from '@/hooks/use-login-page';

function LoginScreen() {
  const { goToNext } = useLoginPage();

  return (
    <div className="flex w-full max-w-sm flex-col gap-6">
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold">Acceso</h1>
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          Catálogo de productos UPC · ingresá con tu usuario y contraseña.
        </p>
      </header>
      <LoginForm onAuthenticated={goToNext} />
    </div>
  );
}

export default function LoginPage() {
  return (
    <main className="flex flex-1 items-center justify-center p-8">
      <Suspense
        fallback={
          <p role="status" className="text-sm text-zinc-500">
            Cargando el acceso…
          </p>
        }
      >
        <LoginScreen />
      </Suspense>
    </main>
  );
}
