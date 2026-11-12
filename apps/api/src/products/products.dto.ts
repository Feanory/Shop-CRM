import { PartialType } from '@nestjs/mapped-types';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsInt,
  IsNumber,
  IsOptional,
  IsPositive,
  IsString,
  Min,
  ValidateNested,
} from 'class-validator';

export class CreateProductDto {
  @IsString() sku: string;
  @IsOptional() @IsString() barcode?: string;
  @IsString() name: string;
  @IsOptional() @IsString() brand?: string;
  @IsOptional() @IsString() category?: string;
  @IsOptional() @IsArray() @IsString({ each: true }) scentNotes?: string[];
  @IsOptional() @IsNumber() @Min(0) purchasePrice?: number;
  @IsNumber() @Min(0) retailPrice: number;
  @IsOptional() @IsInt() @Min(0) minStock?: number;
}

export class UpdateProductDto extends PartialType(CreateProductDto) {}

export class ReceiptItemDto {
  @IsInt() productId: number;
  @IsInt() @IsPositive() quantity: number;
  @IsOptional() @IsNumber() @Min(0) unitCost?: number;
}

/** Goods receipt from a supplier (прихід). Later: filled automatically from an invoice photo by AI. */
export class CreateReceiptDto {
  @IsOptional() @IsInt() supplierId?: number;
  @IsOptional() @IsString() note?: string;
  @IsArray() @ValidateNested({ each: true }) @Type(() => ReceiptItemDto)
  items: ReceiptItemDto[];
}
