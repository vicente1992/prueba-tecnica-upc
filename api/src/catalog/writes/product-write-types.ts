import type { CatalogClient } from '../queries/catalog-queries';

export type ProductWriteClient = CatalogClient;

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
