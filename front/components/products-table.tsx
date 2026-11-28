import Link from 'next/link';
import type { ReactNode } from 'react';
import type { ProductListItem } from '@/lib/products-contract';

type ProductsTableProps = {
  products: ProductListItem[];
  renderActions?: (product: ProductListItem) => ReactNode;
};

const DATE_FORMAT = new Intl.DateTimeFormat('es', {
  dateStyle: 'short',
  timeStyle: 'short',
});

function formatDate(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : DATE_FORMAT.format(date);
}

export function ProductsTable({ products, renderActions }: ProductsTableProps) {
  return (
    <div className="w-full overflow-x-auto">
      <table className="w-full border-collapse text-left text-sm">
        <thead>
          <tr className="border-b border-zinc-300 dark:border-zinc-700">
            <th scope="col" className="py-2 pr-4 font-medium">UPC</th>
            <th scope="col" className="py-2 pr-4 font-medium">Descripción</th>
            <th scope="col" className="py-2 pr-4 font-medium">Categoría</th>
            <th scope="col" className="py-2 pr-4 font-medium">Subcategoría</th>
            <th scope="col" className="py-2 pr-4 font-medium">Alta</th>
            <th scope="col" className="py-2 pr-4 font-medium">Modificación</th>
            <th scope="col" className="py-2 font-medium">
              <span className="sr-only">Acciones</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {products.map((product) => (
            <tr
              key={product.id}
              className="border-b border-zinc-200 last:border-b-0 dark:border-zinc-800"
            >
              <td className="py-2 pr-4 font-mono">{product.upcCode}</td>
              <td className="py-2 pr-4">
                {product.upcDescription ?? (
                  <span className="text-zinc-500">Sin descripción</span>
                )}
              </td>
              <td className="py-2 pr-4">{product.categoryName}</td>
              <td className="py-2 pr-4">{product.subcategoryName}</td>
              <td className="py-2 pr-4">{formatDate(product.dateAdded)}</td>
              <td className="py-2 pr-4">{formatDate(product.updatedDate)}</td>
              <td className="py-2">
                <div className="flex items-center gap-4">
                  <Link
                    href={`/products/${product.id}`}
                    className="underline underline-offset-2"
                  >
                    Ver detalle
                  </Link>
                  {renderActions ? renderActions(product) : null}
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
