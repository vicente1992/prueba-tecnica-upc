'use client';

import Link from 'next/link';
import { SessionGuard } from '@/components/session-guard';
import { SessionSummary } from '@/components/session-summary';

export default function PanelPage() {
  return (
    <main className="flex flex-1 items-center justify-center p-8">
      <SessionGuard>
        {(session) => (
          <div className="flex w-full max-w-2xl flex-col gap-6">
            <Link href="/products" className="self-start text-sm underline underline-offset-2">
              Ver catálogo de productos
            </Link>
            <SessionSummary session={session} />
          </div>
        )}
      </SessionGuard>
    </main>
  );
}
