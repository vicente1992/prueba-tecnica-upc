import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { ChangeEvent } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { apiError, type ApiError } from '@/lib/api-errors';
import { fetchCategories, fetchSubcategories } from '@/lib/categories';
import type { CategorySummary, SubcategorySummary } from '@/lib/categories-contract';
import { createProduct, updateProduct } from '@/lib/products';
import type { ProductListItem, ProductWritePayload } from '@/lib/products-contract';

export type ProductFormMode = 'create' | 'edit';

export type ProductFormValues = {
  upcCode: string;
  upcDescription: string;
  categoryCode: string;
  subCategoryCode: string;
};

type UseProductFormOptions = {
  open: boolean;
  mode: ProductFormMode;
  product: ProductListItem | null;
  products: ProductListItem[];
  onClose: () => void;
  onSaved: () => void;
};

type FieldName = keyof ProductFormValues;

const UPC_FORMAT = /^\d{12}$/;
const DUPLICATE_MESSAGE = 'Ese código UPC ya existe.';

const FIELD_PATTERNS: Array<{ pattern: RegExp; field: FieldName }> = [
  { pattern: /upc/i, field: 'upcCode' },
  { pattern: /subcategor/i, field: 'subCategoryCode' },
  { pattern: /categor/i, field: 'categoryCode' },
  { pattern: /descripci/i, field: 'upcDescription' },
];

function fieldForMessage(message: string): FieldName | null {
  return FIELD_PATTERNS.find(({ pattern }) => pattern.test(message))?.field ?? null;
}

function normalizeDescription(value: string): string | null {
  const trimmed = value.trim();
  return trimmed.length === 0 ? null : trimmed;
}

export function useProductForm({
  open,
  mode,
  product,
  products,
  onClose,
  onSaved,
}: UseProductFormOptions) {
  const router = useRouter();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const subcategoriesRequest = useRef(0);
  const [categories, setCategories] = useState<CategorySummary[]>([]);
  const [categoriesError, setCategoriesError] = useState<string | null>(null);
  const [subcategories, setSubcategories] = useState<SubcategorySummary[]>([]);
  const [subcategoriesLoading, setSubcategoriesLoading] = useState(false);
  const [subcategoriesError, setSubcategoriesError] = useState<string | null>(null);
  const [serverError, setServerError] = useState<ApiError | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    setError,
    control,
    formState: { errors, isSubmitting },
  } = useForm<ProductFormValues>({
    defaultValues: {
      upcCode: '',
      upcDescription: '',
      categoryCode: '',
      subCategoryCode: '',
    },
  });

  const selectedCategory = useWatch({ control, name: 'categoryCode' });
  const selectedSubcategory = useWatch({ control, name: 'subCategoryCode' });

  const loadSubcategories = useCallback(
    async (categoryCode: string): Promise<void> => {
      const request = subcategoriesRequest.current + 1;
      subcategoriesRequest.current = request;
      if (categoryCode.length === 0) {
        setSubcategories([]);
        setSubcategoriesError(null);
        setSubcategoriesLoading(false);
        return;
      }

      setSubcategoriesLoading(true);
      setSubcategoriesError(null);
      const result = await fetchSubcategories(categoryCode);
      if (subcategoriesRequest.current !== request) {
        return;
      }
      setSubcategoriesLoading(false);
      if (!result.ok) {
        if (result.error.code === 'session-expired') {
          router.replace('/login?next=%2Fproducts');
        }
        setSubcategories([]);
        setSubcategoriesError(result.error.message);
        return;
      }
      setSubcategories(result.subcategories);
    },
    [router],
  );

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) {
      return;
    }
    if (!open) {
      if (dialog.open) {
        dialog.close();
      }
      return;
    }

    let active = true;
    if (!dialog.open) {
      dialog.showModal();
    }
    reset({
      upcCode: product?.upcCode ?? '',
      upcDescription: product?.upcDescription ?? '',
      categoryCode: product?.categoryCode ?? '',
      subCategoryCode: product?.subcategoryCode ?? '',
    });

    async function run(): Promise<void> {
      const categoriesResult = await fetchCategories();
      if (!active) {
        return;
      }
      if (!categoriesResult.ok) {
        if (categoriesResult.error.code === 'session-expired') {
          router.replace('/login?next=%2Fproducts');
        }
        setCategories([]);
        setCategoriesError(categoriesResult.error.message);
        return;
      }
      setCategories(categoriesResult.categories);
      setCategoriesError(null);
      if (product) {
        await loadSubcategories(product.categoryCode);
      } else {
        setSubcategories([]);
        setSubcategoriesError(null);
        setSubcategoriesLoading(false);
      }
    }

    run();
    return () => {
      active = false;
    };
  }, [loadSubcategories, open, product, reset, router]);

  function applyServerError(error: ApiError): void {
    if (error.code === 'conflict') {
      setError('upcCode', { type: 'conflict', message: error.message });
      return;
    }
    if (error.code === 'validation' && error.details && error.details.length > 0) {
      const unmatched: string[] = [];
      for (const detail of error.details) {
        const field = fieldForMessage(detail);
        if (field) {
          setError(field, { type: 'validation', message: detail });
        } else {
          unmatched.push(detail);
        }
      }
      setServerError(unmatched.length > 0 ? apiError('validation', unmatched) : null);
      return;
    }
    setServerError(error);
  }

  const submit = handleSubmit(async (values) => {
    setServerError(null);
    const upcCode = values.upcCode.trim();
    const ownId = mode === 'edit' && product ? product.id : null;
    const duplicated = products.some(
      (item) => item.upcCode === upcCode && item.id !== ownId,
    );
    if (duplicated) {
      setError('upcCode', { type: 'duplicate', message: DUPLICATE_MESSAGE });
      return;
    }

    const payload: ProductWritePayload = {
      upcCode,
      upcDescription: normalizeDescription(values.upcDescription),
      categoryCode: values.categoryCode,
      subCategoryCode: values.subCategoryCode,
    };

    const result =
      mode === 'edit' && product
        ? await updateProduct(product.id, payload)
        : await createProduct(payload);

    if (!result.ok) {
      if (result.error.code === 'session-expired') {
        router.replace('/login?next=%2Fproducts');
      }
      applyServerError(result.error);
      return;
    }

    onSaved();
  });

  async function handleCategoryChange(event: ChangeEvent<HTMLSelectElement>): Promise<void> {
    setValue('subCategoryCode', '');
    await loadSubcategories(event.target.value);
  }

  const close = useCallback((): void => {
    setServerError(null);
    onClose();
  }, [onClose]);

  return {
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
    upcCodeRules: {
      validate: (value: string) => {
        const trimmed = value.trim();
        if (trimmed.length === 0) {
          return 'El código UPC es obligatorio.';
        }
        return UPC_FORMAT.test(trimmed) || 'El código UPC debe tener 12 dígitos.';
      },
    },
    categoryRules: {
      validate: (value: string) => value.length > 0 || 'La categoría es obligatoria.',
    },
    subCategoryRules: {
      validate: (value: string) => value.length > 0 || 'La subcategoría es obligatoria.',
    },
  };
}
