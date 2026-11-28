import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import { deleteProduct } from '@/lib/products';
import type { ProductListItem } from '@/lib/products-contract';
import type { Session } from '@/lib/session';
import { useProductsList } from './use-products-list';

export type ProductFormTarget =
  | { mode: 'create' }
  | { mode: 'edit'; product: ProductListItem };

export function useProductsScreen(session: Session) {
  const router = useRouter();
  const { state, retry, reload } = useProductsList();
  const deleteDialogRef = useRef<HTMLDialogElement>(null);
  const [formTarget, setFormTarget] = useState<ProductFormTarget | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ProductListItem | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const canWrite = session.role === 'admin';

  const openCreate = useCallback((): void => {
    setFormTarget({ mode: 'create' });
  }, []);

  const openEdit = useCallback((product: ProductListItem): void => {
    setFormTarget({ mode: 'edit', product });
  }, []);

  const closeForm = useCallback((): void => {
    setFormTarget(null);
  }, []);

  const handleSaved = useCallback((): void => {
    setFormTarget(null);
    reload();
  }, [reload]);

  const requestDelete = useCallback((product: ProductListItem): void => {
    setDeleteError(null);
    setDeleteTarget(product);
  }, []);

  const cancelDelete = useCallback((): void => {
    setDeleteError(null);
    setDeleteTarget(null);
  }, []);

  useEffect(() => {
    const dialog = deleteDialogRef.current;
    if (!dialog) {
      return;
    }
    if (deleteTarget && !dialog.open) {
      dialog.showModal();
      return;
    }
    if (!deleteTarget && dialog.open) {
      dialog.close();
    }
  }, [deleteTarget]);

  const confirmDelete = useCallback(async (): Promise<void> => {
    if (!deleteTarget) {
      return;
    }
    setDeleting(true);
    setDeleteError(null);
    const result = await deleteProduct(deleteTarget.id);
    if (!result.ok) {
      if (result.error.code === 'session-expired') {
        router.replace('/login?next=%2Fproducts');
      }
      setDeleting(false);
      setDeleteError(result.error.message);
      return;
    }
    setDeleting(false);
    setDeleteTarget(null);
    reload();
  }, [deleteTarget, reload, router]);

  return {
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
  };
}
