'use client';

import Link from 'next/link';
import { useAppHeader } from '@/hooks/use-app-header';

export function AppHeader() {
  const { session, logout } = useAppHeader();

  if (!session) {
    return null;
  }

  return (
    <header className="border-b border-zinc-200 bg-white px-6 py-3 dark:border-zinc-800 dark:bg-zinc-950">
      <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-3">
        <Link href="/products" className="text-sm font-semibold">
          Catálogo UPC
        </Link>
        <div className="flex items-center gap-4">
          <p className="flex items-center gap-2 text-sm text-zinc-600 dark:text-zinc-400">
            {session.username}
            <span className="rounded bg-zinc-100 px-2 py-0.5 text-xs font-medium tracking-wide text-zinc-700 uppercase dark:bg-zinc-800 dark:text-zinc-300">
              {session.role}
            </span>
          </p>
          <button
            type="button"
            onClick={logout}
            className="rounded border border-zinc-300 px-3 py-1.5 text-sm font-medium hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800"
          >
            Cerrar sesión
          </button>
        </div>
      </div>
    </header>
  );
}
