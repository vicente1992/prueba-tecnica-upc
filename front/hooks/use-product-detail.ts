import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import type { ApiError } from '@/lib/api-errors';
import { fetchProduct } from '@/lib/products';
import type { ProductDetail } from '@/lib/products-contract';

export type ProductDetailState =
  | { status: 'cargando' }
  | { status: 'listo'; product: ProductDetail }
  | { status: 'no-encontrado' }
  | { status: 'error'; error: ApiError };

export function useProductDetail(id: string) {
  const router = useRouter();
  const [state, setState] = useState<ProductDetailState>({ status: 'cargando' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;

    async function load(): Promise<void> {
      const result = await fetchProduct(id);
      if (!active) {
        return;
      }
      if (!result.ok) {
        if (result.error.code === 'session-expired') {
          router.replace(`/login?next=${encodeURIComponent(`/products/${id}`)}`);
        }
        setState(
          result.error.code === 'not-found'
            ? { status: 'no-encontrado' }
            : { status: 'error', error: result.error },
        );
        return;
      }
      setState({ status: 'listo', product: result.product });
    }

    load();
    return () => {
      active = false;
    };
  }, [attempt, id, router]);

  const retry = useCallback((): void => {
    setState({ status: 'cargando' });
    setAttempt((current) => current + 1);
  }, []);

  return { state, retry };
}
