import { Transform } from 'class-transformer';
import { IsNotEmpty, IsOptional, IsString, Matches } from 'class-validator';

const UPC_PATTERN = /^\d{12}$/;

export class ProductWriteDto {
  @IsString({ message: 'El código UPC debe ser texto' })
  @Matches(UPC_PATTERN, { message: 'El código UPC debe tener 12 dígitos' })
  upcCode: string;

  @IsOptional()
  @IsString({ message: 'La descripción debe ser texto' })
  upcDescription?: string | null;

  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString({ message: 'La categoría debe ser texto' })
  @IsNotEmpty({ message: 'La categoría es requerida' })
  categoryCode: string;

  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString({ message: 'La subcategoría debe ser texto' })
  @IsNotEmpty({ message: 'La subcategoría es requerida' })
  subCategoryCode: string;
}
