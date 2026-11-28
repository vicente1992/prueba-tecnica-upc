import Link from 'next/link';
import type { ProductDetail } from '@/lib/products-contract';

type ProductDetailProps = {
  product: ProductDetail;
};

const DATE_FORMAT = new Intl.DateTimeFormat('es', {
  dateStyle: 'short',
  timeStyle: 'short',
});

function formatDate(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : DATE_FORMAT.format(date);
}

export function ProductDetail({ product }: ProductDetailProps) {
  return (
    <article className="flex w-full max-w-3xl flex-col gap-6">
      <header className="flex flex-col gap-1">
        <Link href="/products" className="self-start text-sm underline underline-offset-2">
          Volver al listado
        </Link>
        <h1 className="text-2xl font-semibold">{product.upcDescription ?? 'Sin descripción registrada'}</h1>
        <p className="font-mono text-sm text-zinc-600 dark:text-zinc-400">{product.upcCode}</p>
      </header>

      <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <dt className="text-xs uppercase tracking-wide text-zinc-500">Categoría</dt>
          <dd>
            {product.categoryName} <span className="text-zinc-500">({product.categoryCode})</span>
          </dd>
        </div>
        <div>
          <dt className="text-xs uppercase tracking-wide text-zinc-500">Subcategoría</dt>
          <dd>
            {product.subcategoryName} <span className="text-zinc-500">({product.subcategoryCode})</span>
          </dd>
        </div>
        <div>
          <dt className="text-xs uppercase tracking-wide text-zinc-500">Descripción</dt>
          <dd>{product.upcDescription ?? 'Sin descripción registrada'}</dd>
        </div>
        <div>
          <dt className="text-xs uppercase tracking-wide text-zinc-500">Fecha de alta</dt>
          <dd>{formatDate(product.dateAdded)}</dd>
        </div>
        <div>
          <dt className="text-xs uppercase tracking-wide text-zinc-500">Fecha de modificación</dt>
          <dd>{formatDate(product.updatedDate)}</dd>
        </div>
        <div>
          <dt className="text-xs uppercase tracking-wide text-zinc-500">Creado por</dt>
          <dd>{product.addedBy}</dd>
        </div>
        <div>
          <dt className="text-xs uppercase tracking-wide text-zinc-500">Modificado por</dt>
          <dd>{product.modifiedBy}</dd>
        </div>
      </dl>
    </article>
  );
}
