'use client';

import { DeleteProductDialog } from '@/components/delete-product-dialog';
import { ProductFormModal } from '@/components/product-form-modal';
import { ProductsError } from '@/components/products-error';
import { ProductsTable } from '@/components/products-table';
import { useProductsScreen } from '@/hooks/use-products-screen';
import type { Session } from '@/lib/session';

type ProductsScreenProps = {
  session: Session;
};

export function ProductsScreen({ session }: ProductsScreenProps) {
  const {
    state,
    retry,
    canWrite,
    formTarget,
    openCreate,
    openEdit,
    closeForm,
    handleSaved,
    deleteDialogRef,
    deleteTarget,
    deleting,
    deleteError,
    requestDelete,
    cancelDelete,
    confirmDelete,
  } = useProductsScreen(session);

  const products = state.status === 'listo' ? state.products : [];

  return (
    <>
      <header className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl font-semibold">Catálogo de productos</h1>
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            {canWrite
              ? 'Consultá, creá, editá y eliminá productos sin salir de esta pantalla.'
              : 'Consulta de sólo lectura: el servidor rechaza cualquier escritura.'}
          </p>
        </div>
        {canWrite ? (
          <button
            type="button"
            onClick={openCreate}
            className="self-start rounded bg-zinc-900 px-4 py-2 font-medium text-white dark:bg-zinc-100 dark:text-zinc-900"
          >
            Nuevo producto
          </button>
        ) : null}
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
      {state.status === 'listo' && (
        <ProductsTable
          products={state.products}
          renderActions={
            canWrite
              ? (product) => (
                  <div className="flex gap-3">
                    <button
                      type="button"
                      onClick={() => openEdit(product)}
                      className="underline underline-offset-2"
                    >
                      Editar
                    </button>
                    <button
                      type="button"
                      onClick={() => requestDelete(product)}
                      className="underline underline-offset-2 text-red-600"
                    >
                      Eliminar
                    </button>
                  </div>
                )
              : undefined
          }
        />
      )}

      <ProductFormModal
        open={formTarget !== null}
        mode={formTarget ? formTarget.mode : 'create'}
        product={formTarget && formTarget.mode === 'edit' ? formTarget.product : null}
        products={products}
        onClose={closeForm}
        onSaved={handleSaved}
      />
      <DeleteProductDialog
        dialogRef={deleteDialogRef}
        product={deleteTarget}
        deleting={deleting}
        error={deleteError}
        onCancel={cancelDelete}
        onConfirm={confirmDelete}
      />
    </>
  );
}
