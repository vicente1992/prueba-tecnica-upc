export type CategorySummary = {
  code: string;
  name: string;
  subcategoryCount: number;
};

export type SubcategorySummary = {
  code: string;
  name: string;
  categoryCode: string;
};

export type ProductSummary = {
  upcCode: string;
  upcDescription: string | null;
  subcategoryCode: string;
  categoryCode: string;
  dateAdded: string;
  updatedDate: string;
  addedBy: string;
  modifiedBy: string;
};

export type ProductListItem = {
  id: number;
  upcCode: string;
  upcDescription: string | null;
  categoryCode: string;
  categoryName: string;
  subcategoryCode: string;
  subcategoryName: string;
  dateAdded: string;
  updatedDate: string;
};

export type ProductDetail = ProductListItem & {
  addedBy: string;
  modifiedBy: string;
};

export type ProductWriteInput = {
  upcCode: string;
  upcDescription?: string | null;
  categoryCode: string;
  subCategoryCode: string;
};

export type ProductWriteActor = {
  username: string;
};

export type ProductWriteErrorCode =
  | 'INVALID_CATEGORY_COMBINATION'
  | 'UPC_ALREADY_EXISTS'
  | 'PRODUCT_NOT_FOUND';

export class ProductWriteError extends Error {
  constructor(
    readonly code: ProductWriteErrorCode,
    message: string,
  ) {
    super(message);
    this.name = 'ProductWriteError';
  }
}
