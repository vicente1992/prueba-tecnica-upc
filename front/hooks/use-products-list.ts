import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import type { ApiError } from '@/lib/api-errors';
import { fetchProducts } from '@/lib/products';
import type { ProductListItem } from '@/lib/products-contract';

export type ProductsListState =
  | { status: 'cargando' }
  | { status: 'listo'; products: ProductListItem[] }
  | { status: 'vacio' }
  | { status: 'error'; error: ApiError };

export function useProductsList() {
  const router = useRouter();
  const [state, setState] = useState<ProductsListState>({ status: 'cargando' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;

    async function load(): Promise<void> {
      const result = await fetchProducts();
      if (!active) {
        return;
      }
      if (!result.ok) {
        if (result.error.code === 'session-expired') {
          router.replace('/login?next=%2Fproducts');
        }
        setState({ status: 'error', error: result.error });
        return;
      }
      setState(
        result.products.length === 0
          ? { status: 'vacio' }
          : { status: 'listo', products: result.products },
      );
    }

    load();
    return () => {
      active = false;
    };
  }, [attempt, router]);

  const retry = useCallback((): void => {
    setState({ status: 'cargando' });
    setAttempt((current) => current + 1);
  }, []);

  const reload = useCallback((): void => {
    setAttempt((current) => current + 1);
  }, []);

  return { state, retry, reload };
}
