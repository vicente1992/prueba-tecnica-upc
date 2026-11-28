'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ProductDetail } from '@/components/product-detail';
import { ProductsError } from '@/components/products-error';
import { SessionGuard } from '@/components/session-guard';
import { useProductDetail } from '@/hooks/use-product-detail';

export default function ProductDetailPage() {
  return (
    <main className="flex flex-1 flex-col gap-6 p-8">
      <SessionGuard>{() => <ProductDetailScreen />}</SessionGuard>
    </main>
  );
}

function ProductDetailScreen() {
  const { id } = useParams<{ id: string }>();
  const { state, retry } = useProductDetail(id);

  if (state.status === 'cargando') {
    return (
      <p role="status" className="text-sm text-zinc-500">
        Cargando el producto…
      </p>
    );
  }

  if (state.status === 'no-encontrado') {
    return (
      <div className="flex flex-col gap-4">
        <ProductsError message="No encontramos ese producto." />
        <Link href="/products" className="self-start text-sm underline underline-offset-2">
          Volver al listado
        </Link>
      </div>
    );
  }

  if (state.status === 'error') {
    return <ProductsError message={state.error.message} onRetry={retry} />;
  }

  return <ProductDetail product={state.product} />;
}
