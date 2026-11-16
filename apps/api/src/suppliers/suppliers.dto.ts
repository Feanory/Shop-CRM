import { PartialType } from '@nestjs/mapped-types';
import { IsBoolean, IsIn, IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';

export const SUPPLIER_STATUSES = ['active', 'archived', 'all'] as const;
export type SupplierStatus = (typeof SUPPLIER_STATUSES)[number];

export class CreateSupplierDto {
  @IsString() @IsNotEmpty() @MaxLength(200) name: string;
  @IsOptional() @IsString() @MaxLength(50) phone?: string | null;
  @IsOptional() @IsString() @MaxLength(200) email?: string | null;
  @IsOptional() @IsString() @MaxLength(1000) note?: string | null;
}

export class UpdateSupplierDto extends PartialType(CreateSupplierDto) {
  /** false archives the supplier: hidden from pickers, old receipts keep the link. */
  @IsOptional() @IsBoolean() isActive?: boolean;
}

/** GET /suppliers query string. */
export class ListSuppliersQueryDto {
  @IsOptional() @IsIn(SUPPLIER_STATUSES) status?: SupplierStatus;
}
