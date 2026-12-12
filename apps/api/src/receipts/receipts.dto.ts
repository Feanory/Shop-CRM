import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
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

export const RECEIPT_STATUSES = ['DRAFT', 'POSTED'] as const;
export type ReceiptStatus = (typeof RECEIPT_STATUSES)[number];

export const MAX_RECEIPT_LINES = 1000;
export const MAX_PAGE_SIZE = 200;

export class ReceiptLineDto {
  @IsInt() productId: number;
  @IsInt() @IsPositive() quantity: number;
  @IsNumber({ maxDecimalPlaces: 2 }) @Min(0) unitCost: number;
  /** New retail price to set when the receipt is posted; empty keeps the current one. */
  @IsOptional() @IsNumber({ maxDecimalPlaces: 2 }) @Min(0) retailPrice?: number | null;
}

/** A supplier item number confirmed for a product; remembered for the supplier when the receipt is saved. */
export class ItemMatchDto {
  @IsString() @MinLength(1) @MaxLength(40) itemNo: string;
  @IsInt() productId: number;
}

/** Body of POST /receipts and PUT /receipts/:id: the whole draft, lines included. */
export class SaveReceiptDto {
  @IsOptional() @IsInt() supplierId?: number | null;
  @IsOptional() @IsString() @MaxLength(100) invoiceNumber?: string | null;
  @IsOptional() @IsString() @MaxLength(1000) note?: string | null;
  @IsArray()
  @ArrayMaxSize(MAX_RECEIPT_LINES)
  @ValidateNested({ each: true })
  @Type(() => ReceiptLineDto)
  items: ReceiptLineDto[];
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(MAX_RECEIPT_LINES)
  @ValidateNested({ each: true })
  @Type(() => ItemMatchDto)
  itemMatches?: ItemMatchDto[];
}

/** GET /receipts query string. Numbers arrive as strings, hence @Type. */
export class ListReceiptsQueryDto {
  @IsOptional() @IsIn(RECEIPT_STATUSES) status?: ReceiptStatus;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) page?: number;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(MAX_PAGE_SIZE) pageSize?: number;
}
