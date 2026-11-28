'use client';

import { useSessionSummary } from '@/hooks/use-session-summary';
import type { Session } from '@/lib/session';

type SessionSummaryProps = {
  session: Session;
};

const WRITE_ACTIONS = ['Crear producto', 'Editar producto', 'Eliminar producto'];

export function SessionSummary({ session }: SessionSummaryProps) {
  const { connection, notice, canWrite, logout, requestWriteAction } = useSessionSummary(session);

  return (
    <div className="flex w-full max-w-2xl flex-col gap-6">
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold">Sesión iniciada</h1>
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          {session.username} · rol <strong>{session.role}</strong>
        </p>
        <p className="text-xs text-zinc-500">
          La credencial vence el {session.expiresAt.toLocaleString('es')}. El rol es informativo: los
          permisos los decide el servidor en cada petición.
        </p>
      </header>

      <p role="status" className="text-sm text-zinc-600 dark:text-zinc-400">
        {connection}
      </p>

      <section className="flex flex-col gap-2">
        <h2 className="text-lg font-medium">Acciones del catálogo</h2>
        {canWrite ? (
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            Tu rol permite escribir. Las rutas reales de escritura llegan con HU-04.
          </p>
        ) : (
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            Tu rol es de sólo lectura: el servidor respondería 403 a cualquier escritura.
          </p>
        )}
        <div className="flex flex-wrap gap-2">
          {WRITE_ACTIONS.map((action) => (
            <button
              key={action}
              type="button"
              onClick={requestWriteAction}
              disabled={!canWrite}
              className="rounded border border-zinc-300 px-3 py-1.5 text-sm disabled:cursor-not-allowed disabled:opacity-50 dark:border-zinc-700"
            >
              {action}
            </button>
          ))}
        </div>
        <p aria-live="polite" role="status" className="min-h-5 text-sm text-amber-700">
          {notice}
        </p>
      </section>

      <button
        type="button"
        onClick={logout}
        className="self-start rounded bg-zinc-900 px-4 py-2 font-medium text-white dark:bg-zinc-100 dark:text-zinc-900"
      >
        Cerrar sesión
      </button>
    </div>
  );
}
