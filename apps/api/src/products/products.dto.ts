import { OmitType, PartialType } from '@nestjs/mapped-types';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsPositive,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';
import {
  PRODUCT_SORT_FIELDS,
  PRODUCT_STATUSES,
  STOCK_FILTERS,
  type ProductSortField,
  type ProductStatus,
  type StockFilter,
} from './product-search.js';

export const MAX_PAGE_SIZE = 200;

/** Type and scent of the invoice line the product is created from; feeds the type translation memory. */
export class InvoiceLineDto {
  @IsString() @MinLength(1) @MaxLength(200) type: string;
  @IsString() @MinLength(1) @MaxLength(200) scent: string;
}

export class CreateProductDto {
  @IsString() sku: string;
  @IsOptional() @IsString() barcode?: string | null;
  @IsString() name: string;
  @IsOptional() @IsString() brand?: string | null;
  @IsOptional() @IsString() category?: string | null;
  @IsOptional() @IsArray() @IsString({ each: true }) scentNotes?: string[];
  @IsOptional() @IsNumber() @Min(0) purchasePrice?: number;
  @IsNumber() @Min(0) retailPrice: number;
  @IsOptional() @IsInt() @Min(0) minStock?: number;
  @IsOptional() @ValidateNested() @Type(() => InvoiceLineDto) invoiceLine?: InvoiceLineDto;
}

export class UpdateProductDto extends PartialType(OmitType(CreateProductDto, ['invoiceLine'] as const)) {
  /** false archives the product: it disappears from lists and checkout but keeps its history. */
  @IsOptional() @IsBoolean() isActive?: boolean;
}

/** GET /products query string. Numbers arrive as strings, hence @Type. */
export class ListProductsQueryDto {
  @IsOptional() @IsString() q?: string;
  @IsOptional() @IsString() brand?: string;
  @IsOptional() @IsString() category?: string;
  @IsOptional() @IsIn(STOCK_FILTERS) stock?: StockFilter;
  @IsOptional() @IsIn(PRODUCT_STATUSES) status?: ProductStatus;
  @IsOptional() @IsIn(PRODUCT_SORT_FIELDS) sort?: ProductSortField;
  @IsOptional() @IsIn(['asc', 'desc']) order?: 'asc' | 'desc';
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) page?: number;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(MAX_PAGE_SIZE) pageSize?: number;
}

export class ReceiptItemDto {
  @IsInt() productId: number;
  @IsInt() @IsPositive() quantity: number;
  @IsOptional() @IsNumber() @Min(0) unitCost?: number;
}

/** Quick goods receipt posted at once. Full receipt documents live in receipts/. */
export class CreateReceiptDto {
  @IsOptional() @IsInt() supplierId?: number;
  @IsOptional() @IsString() note?: string;
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ReceiptItemDto)
  items: ReceiptItemDto[];
}

/** Write-off: damaged, expired, used as a tester, lost. */
export class WriteOffDto {
  @IsInt() @IsPositive() quantity: number;
  @IsString() @MaxLength(200) reason: string;
}

/** Stock count: sets the stock to what was actually counted. */
export class InventoryDto {
  @IsInt() @Min(0) actualStock: number;
  @IsOptional() @IsString() @MaxLength(200) note?: string;
}
