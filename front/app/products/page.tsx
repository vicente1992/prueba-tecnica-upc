'use client';

import { ProductsError } from '@/components/products-error';
import { ProductsTable } from '@/components/products-table';
import { SessionGuard } from '@/components/session-guard';
import { useProductsList } from '@/hooks/use-products-list';

export default function ProductsPage() {
  return (
    <main className="flex flex-1 flex-col gap-6 p-8">
      <SessionGuard>{() => <ProductsScreen />}</SessionGuard>
    </main>
  );
}

function ProductsScreen() {
  const { state, retry } = useProductsList();

  return (
    <>
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold">Catálogo de productos</h1>
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          Consulta de sólo lectura: las acciones de escritura las decide el servidor.
        </p>
      </header>

      {state.status === 'cargando' && (
        <p role="status" className="text-sm text-zinc-500">
          Cargando el catálogo…
        </p>
      )}
      {state.status === 'vacio' && (
        <p role="status" className="text-sm text-zinc-500">
          El catálogo está vacío: todavía no hay productos cargados.
        </p>
      )}
      {state.status === 'error' && (
        <ProductsError message={state.error.message} onRetry={retry} />
      )}
      {state.status === 'listo' && <ProductsTable products={state.products} />}
    </>
  );
}
