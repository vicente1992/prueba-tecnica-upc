import { Injectable, NotFoundException } from '@nestjs/common';
import type { PipeTransform } from '@nestjs/common';
import { PRODUCT_NOT_FOUND_BODY } from '../common/error-bodies';

const NUMERIC_ID = /^\d+$/;

@Injectable()
export class ProductIdPipe implements PipeTransform<string, number> {
  transform(value: string): number {
    const numericId = NUMERIC_ID.test(value) ? Number(value) : Number.NaN;

    if (!Number.isSafeInteger(numericId) || numericId <= 0) {
      throw new NotFoundException(PRODUCT_NOT_FOUND_BODY);
    }

    return numericId;
  }
}
