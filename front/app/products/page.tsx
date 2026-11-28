'use client';

import { ProductsScreen } from '@/components/products-screen';
import { SessionGuard } from '@/components/session-guard';

export default function ProductsPage() {
  return (
    <main className="flex flex-1 flex-col gap-6 p-8">
      <SessionGuard>{(session) => <ProductsScreen session={session} />}</SessionGuard>
    </main>
  );
}
