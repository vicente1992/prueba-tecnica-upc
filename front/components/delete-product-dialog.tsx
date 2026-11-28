'use client';

import type { RefObject } from 'react';
import type { ProductListItem } from '@/lib/products-contract';

type DeleteProductDialogProps = {
  dialogRef: RefObject<HTMLDialogElement | null>;
  product: ProductListItem | null;
  deleting: boolean;
  error: string | null;
  onCancel: () => void;
  onConfirm: () => void;
};

export function DeleteProductDialog({
  dialogRef,
  product,
  deleting,
  error,
  onCancel,
  onConfirm,
}: DeleteProductDialogProps) {
  return (
    <dialog
      ref={dialogRef}
      onCancel={(event) => {
        if (deleting) {
          event.preventDefault();
          return;
        }
        onCancel();
      }}
      className="m-auto w-full max-w-md rounded-lg border border-zinc-300 bg-white p-0 text-zinc-900 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
    >
      <div className="flex flex-col gap-4 p-6">
        <h2 className="text-xl font-semibold">Eliminar producto</h2>
        {product ? (
          <p className="text-sm">
            Vas a eliminar{' '}
            <strong className="font-mono">{product.upcCode}</strong>
            {' — '}
            {product.upcDescription ?? 'sin descripción'}.
          </p>
        ) : null}
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          Esta acción no se puede deshacer.
        </p>
        <div aria-live="polite" role="alert" className="min-h-6 text-sm text-red-600">
          {error ?? ''}
        </div>
        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            disabled={deleting}
            className="rounded border border-zinc-300 px-4 py-2 text-sm disabled:opacity-60 dark:border-zinc-700"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={deleting}
            className="rounded bg-red-600 px-4 py-2 font-medium text-white disabled:opacity-60"
          >
            {deleting ? 'Eliminando…' : 'Eliminar'}
          </button>
        </div>
      </div>
    </dialog>
  );
}
