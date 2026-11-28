'use client';

import { useHomeRedirect } from '@/hooks/use-home-redirect';

export default function HomePage() {
  useHomeRedirect();

  return (
    <main className="flex flex-1 items-center justify-center p-8">
      <p role="status" className="text-sm text-zinc-500">
        Cargando…
      </p>
    </main>
  );
}
