'use client';

import { useProductForm } from '@/hooks/use-product-form';
import type { ProductListItem } from '@/lib/products-contract';

type ProductFormModalProps = {
  open: boolean;
  mode: 'create' | 'edit';
  product: ProductListItem | null;
  products: ProductListItem[];
  onClose: () => void;
  onSaved: () => void;
};

const INPUT_CLASS =
  'rounded border border-zinc-300 px-3 py-2 disabled:opacity-60 dark:border-zinc-700 dark:bg-zinc-950';

export function ProductFormModal({
  open,
  mode,
  product,
  products,
  onClose,
  onSaved,
}: ProductFormModalProps) {
  const {
    dialogRef,
    register,
    errors,
    isSubmitting,
    serverError,
    categories,
    categoriesError,
    subcategories,
    subcategoriesLoading,
    subcategoriesError,
    selectedCategory,
    selectedSubcategory,
    submit,
    close,
    handleCategoryChange,
    upcCodeRules,
    categoryRules,
    subCategoryRules,
  } = useProductForm({ open, mode, product, products, onClose, onSaved });

  const title = mode === 'edit' ? 'Editar producto' : 'Nuevo producto';
  const subcategoryDisabled =
    isSubmitting ||
    selectedCategory.length === 0 ||
    subcategoriesLoading ||
    subcategoriesError !== null;

  return (
    <dialog
      ref={dialogRef}
      onCancel={(event) => {
        if (isSubmitting) {
          event.preventDefault();
          return;
        }
        close();
      }}
      className="m-auto w-full max-w-lg rounded-lg border border-zinc-300 bg-white p-0 text-zinc-900 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
    >
      <form onSubmit={submit} noValidate className="flex flex-col gap-4 p-6">
        <div className="flex flex-col gap-1">
          <h2 className="text-xl font-semibold">{title}</h2>
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            Las fechas y los usuarios de alta y modificación los fija el servidor.
          </p>
        </div>

        <div className="flex flex-col gap-1">
          <label htmlFor="product-upc" className="text-sm font-medium">
            Código UPC
          </label>
          <input
            id="product-upc"
            type="text"
            inputMode="numeric"
            autoComplete="off"
            disabled={isSubmitting}
            aria-invalid={errors.upcCode ? true : undefined}
            aria-describedby={errors.upcCode ? 'product-upc-error' : undefined}
            className={INPUT_CLASS}
            {...register('upcCode', upcCodeRules)}
          />
          {errors.upcCode ? (
            <p id="product-upc-error" className="text-sm text-red-600">
              {errors.upcCode.message}
            </p>
          ) : null}
        </div>

        <div className="flex flex-col gap-1">
          <label htmlFor="product-description" className="text-sm font-medium">
            Descripción
          </label>
          <textarea
            id="product-description"
            rows={2}
            disabled={isSubmitting}
            aria-invalid={errors.upcDescription ? true : undefined}
            aria-describedby={errors.upcDescription ? 'product-description-error' : undefined}
            className={INPUT_CLASS}
            {...register('upcDescription')}
          />
          <p className="text-xs text-zinc-500">Opcional.</p>
          {errors.upcDescription ? (
            <p id="product-description-error" className="text-sm text-red-600">
              {errors.upcDescription.message}
            </p>
          ) : null}
        </div>

        <div className="flex flex-col gap-1">
          <label htmlFor="product-category" className="text-sm font-medium">
            Categoría
          </label>
          <select
            id="product-category"
            value={selectedCategory}
            disabled={isSubmitting || categories.length === 0}
            aria-invalid={errors.categoryCode ? true : undefined}
            aria-describedby={errors.categoryCode ? 'product-category-error' : undefined}
            className={INPUT_CLASS}
            {...register('categoryCode', { ...categoryRules, onChange: handleCategoryChange })}
          >
            <option value="">Seleccioná una categoría</option>
            {categories.map((category) => (
              <option key={category.code} value={category.code}>
                {category.name} ({category.code})
              </option>
            ))}
          </select>
          {categoriesError ? (
            <p className="text-sm text-red-600">{categoriesError}</p>
          ) : null}
          {errors.categoryCode ? (
            <p id="product-category-error" className="text-sm text-red-600">
              {errors.categoryCode.message}
            </p>
          ) : null}
        </div>

        <div className="flex flex-col gap-1">
          <label htmlFor="product-subcategory" className="text-sm font-medium">
            Subcategoría
          </label>
          <select
            id="product-subcategory"
            value={selectedSubcategory}
            disabled={subcategoryDisabled}
            aria-invalid={errors.subCategoryCode ? true : undefined}
            aria-describedby={
              errors.subCategoryCode ? 'product-subcategory-error' : undefined
            }
            className={INPUT_CLASS}
            {...register('subCategoryCode', subCategoryRules)}
          >
            <option value="">
              {subcategoriesLoading
                ? 'Cargando subcategorías…'
                : 'Seleccioná una subcategoría'}
            </option>
            {subcategories.map((subcategory) => (
              <option key={subcategory.code} value={subcategory.code}>
                {subcategory.name} ({subcategory.code})
              </option>
            ))}
          </select>
          {subcategoriesError ? (
            <p className="text-sm text-red-600">{subcategoriesError}</p>
          ) : null}
          {errors.subCategoryCode ? (
            <p id="product-subcategory-error" className="text-sm text-red-600">
              {errors.subCategoryCode.message}
            </p>
          ) : null}
        </div>

        <div aria-live="polite" role="alert" className="min-h-6 text-sm text-red-600">
          {serverError?.message ?? ''}
        </div>

        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={close}
            disabled={isSubmitting}
            className="rounded border border-zinc-300 px-4 py-2 text-sm disabled:opacity-60 dark:border-zinc-700"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={isSubmitting || subcategoriesLoading || subcategoriesError !== null}
            className="rounded bg-zinc-900 px-4 py-2 font-medium text-white disabled:opacity-60 dark:bg-zinc-100 dark:text-zinc-900"
          >
            {isSubmitting ? 'Guardando…' : 'Guardar'}
          </button>
        </div>
      </form>
    </dialog>
  );
}
