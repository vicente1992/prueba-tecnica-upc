import { NotFoundException } from '@nestjs/common';
import { describe, expect, it } from 'vitest';
import { PRODUCT_NOT_FOUND_BODY } from '../../src/common/error-bodies';
import { ProductIdPipe } from '../../src/products/product-id.pipe';

const pipe = new ProductIdPipe();

describe('ProductIdPipe', () => {
  it('entrega el identificador como número para la consulta', () => {
    expect(pipe.transform('46')).toBe(46);
  });

  it('ignora los ceros a la izquierda del identificador', () => {
    expect(pipe.transform('0046')).toBe(46);
  });

  it.each(['abc', '1.5', '-1', '', ' 7 ', '0', '9999999999999999999999'])(
    'rechaza %j con producto no encontrado',
    (id) => {
      let failure: unknown;

      try {
        pipe.transform(id);
      } catch (error) {
        failure = error;
      }

      expect(failure).toBeInstanceOf(NotFoundException);
      expect((failure as NotFoundException).getResponse()).toEqual(
        PRODUCT_NOT_FOUND_BODY,
      );
    },
  );
});
